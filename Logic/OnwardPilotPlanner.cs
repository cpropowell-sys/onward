using System.Text.Json;
using CarCareTracker.Helper;

namespace CarCareTracker.Logic;

// An intentionally synthetic pilot. This service has no provider, phone numbers, vehicle
// records or production message bodies, even when the worker is active.
public sealed class OnwardPilotPlanner
{
    public const int MaximumRuns = 120;
    private readonly object gate = new();
    private readonly string file;
    public OnwardPilotPlanner(IWebHostEnvironment env)
    {
        file = Path.Combine(env.ContentRootPath, "data", "onward", "dry-run-plans.json");
    }

    public static readonly IReadOnlyDictionary<string, string> Scenarios =
        new System.Collections.ObjectModel.ReadOnlyDictionary<string, string>(
        new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["due"] = "Due and approved",
        ["not-due"] = "Not due yet",
        ["quiet"] = "Quiet hours",
        ["booked"] = "Service already booked",
        ["completed"] = "Service completed",
        ["opted-out"] = "Driver opted out",
        ["no-consent"] = "No SMS consent",
        ["unapproved"] = "Draft not approved"
    });

    public static string Decide(string scenario) => scenario switch
    {
        "due" => "Would queue",
        "not-due" => "Deferred: service not due",
        "quiet" => "Deferred: driver local quiet hours",
        "booked" => "Skipped: appointment booked",
        "completed" => "Skipped: service completed",
        "opted-out" => "Blocked: driver opted out",
        "no-consent" => "Blocked: SMS consent missing",
        "unapproved" => "Blocked: draft approval missing",
        _ => throw new ArgumentException("Unknown sample scenario", nameof(scenario))
    };

    public sealed record Run(Guid Id, string Scenario, DateTimeOffset CreatedUtc,
        DateTimeOffset DueUtc, DateTimeOffset? EvaluatedUtc, string Result);
    private sealed record Store(int Version, List<Run> Runs);

    public IReadOnlyList<Run> Read()
    {
        lock (gate) return Load().OrderByDescending(x => x.CreatedUtc).ToArray();
    }

    public bool Plan(Guid id, string scenario, int minutes, DateTimeOffset now)
    {
        if (id == Guid.Empty || !Scenarios.ContainsKey(scenario) || minutes is not (0 or 1 or 5))
            throw new ArgumentException("Invalid dry-run request.");
        lock (gate)
        {
            var rows = Load();
            if (rows.Any(x => x.Id == id)) return false;
            if (rows.Count >= MaximumRuns)
                throw new InvalidOperationException("Pilot storage limit reached.");
            rows.Add(new(id, scenario, now, now.AddMinutes(minutes), minutes == 0 ? now : null,
                minutes == 0 ? Decide(scenario) : "Scheduled simulation"));
            Save(rows);
            return true;
        }
    }

    public bool Cancel(Guid id, DateTimeOffset now)
    {
        lock (gate)
        {
            var rows = Load();
            int index = rows.FindIndex(x => x.Id == id && x.EvaluatedUtc == null);
            if (index < 0) return false;
            rows[index] = rows[index] with { EvaluatedUtc = now, Result = "Cancelled" };
            Save(rows);
            return true;
        }
    }

    public void EvaluateDue(DateTimeOffset now)
    {
        lock (gate)
        {
            var rows = Load();
            bool changed = false;
            for (int i = 0; i < rows.Count; ++i)
            {
                var row = rows[i];
                if (row.EvaluatedUtc != null || row.DueUtc > now) continue;
                rows[i] = row with { EvaluatedUtc = now, Result = Decide(row.Scenario) };
                changed = true;
            }
            if (changed) Save(rows);
        }
    }

    public int ClearFinished()
    {
        lock (gate)
        {
            var rows = Load();
            int count = rows.RemoveAll(row => row.EvaluatedUtc != null);
            if (count > 0) Save(rows);
            return count;
        }
    }

    private List<Run> Load()
    {
        try
        {
            using var input = File.OpenRead(file);
            if (input.Length is < 2 or > 262144) throw new InvalidDataException("Invalid dry-run store.");
            var state = JsonSerializer.Deserialize<Store>(input);
            if (state is not { Version: 1, Runs: not null } || state.Runs.Count > MaximumRuns ||
                state.Runs.Any(x => x is null || x.Id == Guid.Empty || x.Scenario is null ||
                    !Scenarios.ContainsKey(x.Scenario) || x.CreatedUtc == default || x.DueUtc < x.CreatedUtc ||
                    (x.EvaluatedUtc == null ? x.Result != "Scheduled simulation" :
                     x.Result != "Cancelled" && x.Result != Decide(x.Scenario))) ||
                state.Runs.Select(x => x.Id).Distinct().Count() != state.Runs.Count)
                throw new InvalidDataException("Invalid dry-run store.");
            return state.Runs;
        }
        catch (FileNotFoundException) { return []; }
        catch (DirectoryNotFoundException) { return []; }
        catch (JsonException) { throw new InvalidDataException("Unreadable dry-run store."); }
    }

    private void Save(List<Run> rows)
    {
        string dir = Path.GetDirectoryName(file)!;
        Directory.CreateDirectory(dir);
        string temp = Path.Combine(dir, Guid.NewGuid().ToString("N") + ".tmp");
        try
        {
            using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                JsonSerializer.Serialize(output, new Store(1, rows));
                output.Flush(flushToDisk: true);
            }
            File.Move(temp, file, overwrite: true);
        }
        finally
        {
            try { File.Delete(temp); }
            catch (IOException) {}
            catch (UnauthorizedAccessException) {}
        }
    }
}

public sealed class OnwardPilotWorker(OnwardPilotPlanner planner, IConfigHelper config,
    IConfiguration settings, ILogger<OnwardPilotWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(15));
        bool reported = false;
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            if (!config.GetServerAuthEnabled() ||
                StaticHelper.CheckConfigBoolean(settings, "ONWARD_DISABLE_DRY_RUN")) continue;
            try
            {
                planner.EvaluateDue(DateTimeOffset.UtcNow);
                reported = false;
            }
            catch (Exception ex) when (ex is IOException || ex is InvalidDataException || ex is UnauthorizedAccessException)
            {
                if (!reported) logger.LogWarning("Onward dry runs paused: the simulation store is unavailable.");
                reported = true;
            }
        }
    }
}
