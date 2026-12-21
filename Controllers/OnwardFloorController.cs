using CarCareTracker.External.Interfaces;
using CarCareTracker.Helper;
using CarCareTracker.Logic;
using CarCareTracker.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace CarCareTracker.Controllers
{
    // The mechanic's view: every open job in the shop, and what's needed to do each one.
    // Jobs are the existing planner records. Finishing a job still goes through
    // Vehicle/UpdatePlanRecordProgress so service history and reminders behave as before.
    [Authorize]
    public class OnwardFloorController : Controller
    {
        private readonly IVehicleDataAccess _vehicles;
        private readonly IPlanRecordDataAccess _plans;
        private readonly IServiceRecordDataAccess _services;
        private readonly ICollisionRecordDataAccess _repairs;
        private readonly IReminderRecordDataAccess _reminders;
        private readonly IReminderHelper _reminderHelper;
        private readonly IVehicleLogic _vehicleLogic;
        private readonly IUserLogic _userLogic;
        private readonly IFileHelper _files;
        private readonly IConfigHelper _config;

        public OnwardFloorController(IVehicleDataAccess vehicles, IPlanRecordDataAccess plans,
            IServiceRecordDataAccess services, ICollisionRecordDataAccess repairs,
            IReminderRecordDataAccess reminders, IReminderHelper reminderHelper,
            IVehicleLogic vehicleLogic, IUserLogic userLogic, IFileHelper files, IConfigHelper config)
        {
            _vehicles = vehicles;
            _plans = plans;
            _services = services;
            _repairs = repairs;
            _reminders = reminders;
            _reminderHelper = reminderHelper;
            _vehicleLogic = vehicleLogic;
            _userLogic = userLogic;
            _files = files;
            _config = config;
        }

        private int GetUserID() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? string.Empty);

        private bool Can(int vehicleId, HouseholdPermission permission) =>
            vehicleId != default && _userLogic.UserCanEditVehicle(GetUserID(), vehicleId, permission);

        private List<Vehicle> ShopVehicles()
        {
            var vehicles = _vehicles.GetVehicles();
            if (!User.IsInRole(nameof(UserData.IsRootUser)))
                vehicles = _userLogic.FilterUserVehicles(vehicles, GetUserID());
            return vehicles.Where(v => string.IsNullOrWhiteSpace(v.SoldDate)).ToList();
        }

        private static object Car(Vehicle v) => new
        {
            id = v.Id,
            plate = StaticHelper.GetVehicleIdentifier(v),
            name = string.Join(" ", new[] { v.Year.ToString(), v.Make, v.Model, OnwardTrim.Read(v.ExtraFields) }
                .Where(x => !string.IsNullOrWhiteSpace(x))),
            hours = v.UseHours,
            odometerOptional = v.OdometerOptional
        };

        private static object Job(PlanRecord p, Vehicle v) => new
        {
            id = p.Id,
            title = p.Description,
            stage = p.Progress.ToString(),
            priority = p.Priority.ToString(),
            waiting = OnwardJob.Read(p.Notes, OnwardJob.Waiting),
            tech = OnwardJob.Read(p.Notes, OnwardJob.Tech),
            // Status lines are shown as badges, so leave them out of the note body.
            notes = OnwardJob.Set(OnwardJob.Set(p.Notes, OnwardJob.Waiting, null), OnwardJob.Tech, null),
            modified = p.DateModified.ToUniversalTime().ToString("o"),
            car = Car(v)
        };

        public IActionResult Index() => View();

        [HttpGet]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public IActionResult Board()
        {
            var vehicles = ShopVehicles();
            var jobs = vehicles
                .SelectMany(v => _plans.GetPlanRecordsByVehicleId(v.Id).Select(p => new { p, v }))
                .Where(x => x.p.Progress != PlanProgress.Done || x.p.DateModified > DateTime.Now.AddHours(-36))
                .OrderBy(x => x.p.Priority).ThenBy(x => x.p.DateCreated)
                .Select(x => Job(x.p, x.v))
                .ToList();
            var cars = vehicles.OrderBy(v => v.Make).ThenBy(v => v.Model).Select(Car).ToList();
            return Json(new { jobs, cars, waitingReasons = OnwardJob.WaitingReasons });
        }

        [HttpGet]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public IActionResult Sheet(int jobId)
        {
            var job = _plans.GetPlanRecordById(jobId);
            if (job is null || job.Id == default || !Can(job.VehicleId, HouseholdPermission.View))
                return Json(OperationResponse.Failed("This job is no longer available."));
            var vehicle = _vehicles.GetVehicleById(job.VehicleId);
            var miles = _vehicleLogic.GetMaxMileage(job.VehicleId);

            var history = _services.GetServiceRecordsByVehicleId(job.VehicleId)
                .Select(x => new { x.Date, x.Mileage, x.Description, x.Notes })
                .Concat(_repairs.GetCollisionRecordsByVehicleId(job.VehicleId)
                    .Select(x => new { x.Date, x.Mileage, x.Description, x.Notes }))
                .OrderByDescending(x => x.Date).Take(6)
                .Select(x => new { date = x.Date.ToString("MMM d, yyyy"), mileage = x.Mileage, title = x.Description, notes = x.Notes });

            var linked = job.ReminderRecordIds.Append(job.ReminderRecordId).Where(x => x != default).ToHashSet();
            var records = _reminders.GetReminderRecordsByVehicleId(job.VehicleId);
            var due = _reminderHelper.GetReminderRecordViewModels(records, miles, DateTime.Today)
                .Where(r => linked.Contains(r.Id) || r.Urgency != ReminderUrgency.NotUrgent)
                .Select(r => new
                {
                    id = r.Id,
                    title = r.Description,
                    status = r.Urgency == ReminderUrgency.PastDue ? "Overdue" : r.Urgency == ReminderUrgency.NotUrgent ? "Not due yet" : "Due soon",
                    added = linked.Contains(r.Id),
                    oneTime = !records.Any(x => x.Id == r.Id && x.IsRecurring)
                });

            return Json(new
            {
                success = true,
                job = Job(job, vehicle),
                mileage = miles,
                specs = OnwardJob.SpecNames.Select(name => new
                {
                    name,
                    value = vehicle.ExtraFields.FirstOrDefault(f => f.Name == name)?.Value ?? string.Empty
                }),
                history,
                reminders = due,
                photos = job.Files.Select(f => new { name = f.Name, location = f.Location }),
                canEdit = Can(job.VehicleId, HouseholdPermission.Edit)
            });
        }

        // Load a job for editing, apply the change, save. Returns a failure when not allowed.
        private IActionResult Change(int jobId, Func<PlanRecord, string?> apply)
        {
            var job = _plans.GetPlanRecordById(jobId);
            if (job is null || job.Id == default) return Json(OperationResponse.Failed("This job is no longer available."));
            if (!Can(job.VehicleId, HouseholdPermission.Edit)) return Json(OperationResponse.Failed("Access Denied"));
            if (job.Progress == PlanProgress.Done) return Json(OperationResponse.Failed("This job is already finished."));
            var problem = apply(job);
            if (problem is not null) return Json(OperationResponse.Failed(problem));
            job.DateModified = DateTime.Now;
            return Json(OperationResponse.Conditional(_plans.SavePlanRecordToVehicle(job), string.Empty, StaticHelper.GenericErrorMessage));
        }

        [HttpPost]
        public IActionResult SetWaiting(int jobId, string? reason) => Change(jobId, job =>
        {
            if (!string.IsNullOrEmpty(reason) && !OnwardJob.WaitingReasons.Contains(reason)) return "Choose a reason.";
            job.Notes = OnwardJob.Set(job.Notes, OnwardJob.Waiting, reason);
            return null;
        });

        [HttpPost]
        public IActionResult Claim(int jobId, string? tech) => Change(jobId, job =>
        {
            job.Notes = OnwardJob.Set(job.Notes, OnwardJob.Tech, tech);
            return null;
        });

        [HttpPost]
        public IActionResult AddNote(int jobId, string? note, string? tech, string? stamp) => Change(jobId, job =>
        {
            var text = OnwardJob.OneLine(note, 500);
            if (text.Length == 0) return "Write a note first.";
            var who = OnwardJob.OneLine(tech, 40);
            job.Notes = OnwardJob.Append(job.Notes,
                $"[{(string.IsNullOrWhiteSpace(stamp) ? DateTime.Now.ToString("MMM d h:mm tt") : OnwardJob.OneLine(stamp, 30))}{(who.Length > 0 ? " · " + who : "")}] {text}");
            return null;
        });

        [HttpPost]
        public IActionResult AddPhotos(int jobId, List<UploadedFiles> photos) => Change(jobId, job =>
        {
            // Accept only files that were just uploaded to the temporary folder.
            var fresh = photos.Where(p => p.Location is not null && p.Location.StartsWith("/temp/")
                && !p.Location.Contains("..") && new[] { ".jpg", ".jpeg", ".png" }.Contains(Path.GetExtension(p.Location).ToLowerInvariant())).ToList();
            if (fresh.Count == 0) return "Choose a JPG or PNG photo.";
            job.Files.AddRange(fresh.Select(p => new UploadedFiles
            {
                Name = OnwardJob.OneLine(p.Name, 120),
                Location = _files.MoveFileFromTemp(p.Location, "documents/")
            }));
            return null;
        });

        [HttpPost]
        public IActionResult ToggleReminder(int jobId, int reminderId) => Change(jobId, job =>
        {
            var reminder = _reminders.GetReminderRecordById(reminderId);
            if (reminder is null || reminder.Id == default || reminder.VehicleId != job.VehicleId)
                return "That reminder is not for this vehicle.";
            var line = "Also: " + OnwardJob.OneLine(reminder.Description, 150);
            var ids = job.ReminderRecordIds.Append(job.ReminderRecordId).Where(x => x != default).Distinct().ToList();
            if (ids.Remove(reminderId))
                job.Notes = string.Join("\n", job.Notes.Replace("\r", "").Split('\n').Where(x => x != line)).Trim();
            else
            {
                ids.Add(reminderId);
                job.Notes = OnwardJob.Append(job.Notes, line);
            }
            job.ReminderRecordId = default;
            job.ReminderRecordIds = ids;
            return null;
        });

        [HttpPost]
        public IActionResult SaveSpecs(int vehicleId, List<ExtraField> specs)
        {
            if (!Can(vehicleId, HouseholdPermission.Edit)) return Json(OperationResponse.Failed("Access Denied"));
            var vehicle = _vehicles.GetVehicleById(vehicleId);
            foreach (var spec in specs.Where(s => OnwardJob.SpecNames.Contains(s.Name)))
            {
                vehicle.ExtraFields.RemoveAll(f => f.Name == spec.Name);
                var value = OnwardJob.OneLine(spec.Value, 120);
                if (value.Length > 0)
                    vehicle.ExtraFields.Add(new ExtraField { Name = spec.Name, Value = value, FieldType = ExtraFieldType.Text });
            }
            return Json(OperationResponse.Conditional(_vehicles.SaveVehicle(vehicle), string.Empty, StaticHelper.GenericErrorMessage));
        }

        [HttpPost]
        public IActionResult NewJob(int vehicleId, string? title, string? notes, PlanPriority priority = PlanPriority.Normal, string? waiting = null)
        {
            if (!Can(vehicleId, HouseholdPermission.Edit)) return Json(OperationResponse.Failed("Access Denied"));
            var description = OnwardJob.OneLine(title, 150);
            if (description.Length == 0) return Json(OperationResponse.Failed("Say what needs doing."));
            if (!Enum.IsDefined(priority)) priority = PlanPriority.Normal;
            var body = (notes ?? string.Empty).Trim();
            if (body.Length > 1000) body = body.Substring(0, 1000);
            if (waiting is not null && OnwardJob.WaitingReasons.Contains(waiting))
                body = OnwardJob.Set(body, OnwardJob.Waiting, waiting);
            var saved = _plans.SavePlanRecordToVehicle(new PlanRecord
            {
                VehicleId = vehicleId,
                Description = description,
                Notes = body,
                Priority = priority,
                Progress = PlanProgress.Backlog,
                ImportMode = ImportMode.ServiceRecord,
                DateCreated = DateTime.Now,
                DateModified = DateTime.Now
            });
            return Json(OperationResponse.Conditional(saved, string.Empty, StaticHelper.GenericErrorMessage));
        }
    }
}
