using CarCareTracker.Models;

namespace CarCareTracker.Helper;

// Shop floor details that travel with the existing planner and vehicle records.
// Job state is kept as labelled lines in the job notes, so it survives the standard
// planner editor and needs no database migration.
public static class OnwardJob
{
    public const string Waiting = "Waiting on";
    public const string Tech = "Tech";

    public static readonly string[] WaitingReasons = { "Parts", "Customer approval", "Advisor" };

    public static readonly string[] SpecNames =
    {
        "Oil type", "Oil capacity", "Oil filter", "Drain plug torque", "Wheel torque",
        "Tire size", "Tire pressure", "Coolant", "Heads up"
    };

    public static string Read(string? notes, string label)
    {
        var prefix = label + ":";
        var line = Lines(notes).FirstOrDefault(x => x.StartsWith(prefix, StringComparison.OrdinalIgnoreCase));
        return line is null ? string.Empty : line.Substring(prefix.Length).Trim();
    }

    public static string Set(string? notes, string label, string? value)
    {
        var prefix = label + ":";
        var lines = Lines(notes).Where(x => !x.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)).ToList();
        if (!string.IsNullOrWhiteSpace(value)) lines.Add(prefix + " " + OneLine(value, 80));
        return string.Join("\n", lines).Trim();
    }

    public static string Append(string? notes, string line) =>
        string.Join("\n", Lines(notes).Append(line)).Trim();

    public static string OneLine(string? value, int max)
    {
        var text = string.Join(" ", (value ?? string.Empty).Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
        return text.Length > max ? text.Substring(0, max) : text;
    }

    private static IEnumerable<string> Lines(string? notes) =>
        string.IsNullOrWhiteSpace(notes) ? Enumerable.Empty<string>() : notes.Replace("\r", "").Split('\n');

    // The vehicle editor drops fields missing from its template. Keep recorded specs.
    public static List<ExtraField> WithSpecs(List<ExtraField> template, IEnumerable<ExtraField>? recorded)
    {
        var fields = template.ToList();
        foreach (var name in SpecNames)
            if (recorded?.Any(x => x.Name == name) == true && !fields.Any(x => x.Name == name))
                fields.Add(new ExtraField { Name = name, FieldType = ExtraFieldType.Text });
        return fields;
    }
}
