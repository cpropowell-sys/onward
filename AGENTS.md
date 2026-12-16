# Onward interface work

Read DESIGN.md before changing any screen, modal or customer-facing message. Apply the shared Onward components and theme tokens to new features as well as existing pages. Extend the shared components first when a pattern repeats. Keep the design notes and tests current.

Run `node tests/vehicle-picker.cjs` after changing vehicle selection, then run the .NET build and check the affected screens with an empty shop and with representative records when those runtimes are available. Report missing checks explicitly.
