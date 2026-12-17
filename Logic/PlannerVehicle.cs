using System.Globalization;
using System.Text.RegularExpressions;
using CarCareTracker.Helper;
using CarCareTracker.Models;

namespace CarCareTracker.Logic;

public sealed record PlannerVehicle(int Id, string Label)
{
    public static bool IsActive(Vehicle v) => v.Id > 0 && string.IsNullOrWhiteSpace(v.SoldDate);

    // Input fields can be typed manually. Reject obvious contact details, VINs and markup.
    private static string Part(string? value)
    {
        string text = Regex.Replace(value ?? "", @"\s+", " ").Trim();
        if (text.Length > 56 || Regex.IsMatch(text, @"(?i)[<>@:/\\]|www\.|\b[a-z0-9]{17}\b|(?:\d[\s.()+-]*){7}"))
            return "";
        return text;
    }

    public static PlannerVehicle ForPicker(Vehicle vehicle)
    {
        var model = Part(vehicle.Model);
        var make = Part(vehicle.Make);
        var parts = new[] { vehicle.Year > 0 ? vehicle.Year.ToString() : "", make, model, Part(OnwardTrim.Read(vehicle.ExtraFields)) };
        var label = make == "" && model == "" ? "Vehicle" : string.Join(" ", parts.Where(s => s != ""));
        return new(vehicle.Id, label);
    }

    // Never send arbitrary shop text to the browser. Keep in sync with onwardServices.
    private static readonly string[] Templates = [
        "Engine oil change", "Coolant check", "Brake fluid check", "Transmission fluid check",
        "Tire rotation", "Tire tread check", "Spark plug service", "Ignition system check",
        "Battery and charging test"
    ];

    public static object Service(ReminderRecord reminder, string unit)
    {
        var title = reminder.Description?.Trim();
        var service = Templates.FirstOrDefault(t => string.Equals(t, title, StringComparison.OrdinalIgnoreCase))
            ?? (string.Equals("Oil change", title, StringComparison.OrdinalIgnoreCase) ? Templates[0] : "Maintenance reminder");
        List<string> due = [];
        if (reminder.Metric is ReminderMetric.Date or ReminderMetric.Both && reminder.Date != default)
            due.Add(reminder.Date.ToString("MMM d, yyyy", CultureInfo.InvariantCulture));
        if (reminder.Metric is ReminderMetric.Odometer or ReminderMetric.Both && reminder.Mileage >= 0)
            due.Add(reminder.Mileage.ToString("N0", CultureInfo.InvariantCulture) + " " + unit);
        return new { service, timing = string.Join(" or ", due) };
    }
}
