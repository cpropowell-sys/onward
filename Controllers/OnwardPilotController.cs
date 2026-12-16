using CarCareTracker.Helper;
using CarCareTracker.Logic;
using CarCareTracker.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CarCareTracker.Controllers;

[Authorize(AuthenticationSchemes = "AuthN", Roles = nameof(UserData.IsRootUser))]
[AutoValidateAntiforgeryToken]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class OnwardPilotController(OnwardPilotPlanner planner, IConfigHelper config,
    IConfiguration settings, IWebHostEnvironment environment) : Controller
{
    private bool Available() => config.GetServerAuthEnabled() &&
        !StaticHelper.CheckConfigBoolean(settings, "ONWARD_DISABLE_DRY_RUN");

    private string TrialDataRoot => Path.Combine(environment.ContentRootPath, "data");

    [HttpGet]
    public IActionResult Index()
    {
        if (!Available()) return StatusCode(403);
        ViewData["TwilioReady"] = OnwardTwilioTestProbe.Ready;
        ViewData["TwilioTrial"] = OnwardTwilioTrial.GetAvailability(TrialDataRoot);
        try { return View(planner.Read()); }
        catch (Exception ex) when (ex is IOException || ex is InvalidDataException || ex is UnauthorizedAccessException)
        {
            ViewData["StorageUnavailable"] = true;
            return View(Array.Empty<OnwardPilotPlanner.Run>());
        }
    }

    [HttpPost]
    [RequestSizeLimit(8192)]
    public async Task<IActionResult> CheckTwilio(CancellationToken cancellationToken)
    {
        if (!Available() || !OnwardTwilioTestProbe.Ready) return StatusCode(403);
        TempData["PilotNotice"] = await OnwardTwilioTestProbe.CheckAsync(cancellationToken);
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [RequestSizeLimit(8192)]
    public async Task<IActionResult> SendTwilioTrial([FromForm] string? confirm, CancellationToken cancellationToken)
    {
        if (!Available() || !OnwardTwilioTrial.IsStaging) return StatusCode(403);
        if (!ModelState.IsValid || confirm != "yes") return BadRequest("Confirm this trial text first.");
        TempData["PilotNotice"] = await OnwardTwilioTrial.SendAttemptAsync(TrialDataRoot, cancellationToken);
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [RequestSizeLimit(8192)]
    public IActionResult Run(Guid id, string? scenario, int minutes)
    {
        if (!Available()) return StatusCode(403);
        if (!ModelState.IsValid || id == Guid.Empty || scenario == null ||
            !OnwardPilotPlanner.Scenarios.ContainsKey(scenario) || minutes is not (0 or 1 or 5))
            return BadRequest("Choose a valid sample and run time. Nothing was sent.");
        try
        {
            bool accepted = planner.Plan(id, scenario, minutes, DateTimeOffset.UtcNow);
            TempData["PilotNotice"] = !accepted ? "Duplicate request ignored. Nothing was sent."
                : minutes == 0 ? "Simulation recorded. Nothing was sent." : "Simulation scheduled. Nothing will be sent.";
        }
        catch (InvalidOperationException)
        {
            TempData["PilotNotice"] = "Simulation history is full. Clear finished runs to continue.";
        }
        catch (Exception ex) when (ex is IOException || ex is InvalidDataException || ex is UnauthorizedAccessException)
        {
            TempData["PilotNotice"] = "Couldn’t record the simulation. Nothing was sent.";
        }
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [RequestSizeLimit(8192)]
    public IActionResult Cancel(Guid id)
    {
        if (!Available()) return StatusCode(403);
        try
        {
            TempData["PilotNotice"] = planner.Cancel(id, DateTimeOffset.UtcNow)
                ? "Scheduled simulation cancelled." : "No pending simulation to cancel.";
        }
        catch (Exception ex) when (ex is IOException || ex is InvalidDataException || ex is UnauthorizedAccessException)
        {
            TempData["PilotNotice"] = "Couldn’t update the simulation. Nothing was sent.";
        }
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [RequestSizeLimit(8192)]
    public IActionResult ClearFinished()
    {
        if (!Available()) return StatusCode(403);
        try
        {
            int removed = planner.ClearFinished();
            TempData["PilotNotice"] = $"{removed} finished simulation(s) cleared. Scheduled runs are unchanged.";
        }
        catch (Exception ex) when (ex is IOException || ex is InvalidDataException || ex is UnauthorizedAccessException)
        {
            TempData["PilotNotice"] = "Couldn’t clear the history. Nothing was sent.";
        }
        return RedirectToAction(nameof(Index));
    }
}
