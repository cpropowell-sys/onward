using CarCareTracker.Models;

namespace CarCareTracker.Helper;

public static class OnwardTrim
{
    public static bool IsTrim(ExtraField field) =>
        string.Equals(field.Name, "Trim", StringComparison.OrdinalIgnoreCase);

    public static string Read(IEnumerable<ExtraField>? fields) =>
        fields?.FirstOrDefault(IsTrim)?.Value?.Trim() ?? string.Empty;

    // The standard editor drops fields absent from the configured template.
    // Work on a copy so a shop's field definitions stay unchanged.
    public static List<ExtraField> WithTrim(IEnumerable<ExtraField> template)
    {
        var fields = template.ToList();
        if (!fields.Any(IsTrim))
            fields.Add(new ExtraField { Name = "Trim", FieldType = ExtraFieldType.Text });
        return fields;
    }
}
