$(function () {
    //bind functions on page load
    var vehicleId = GetVehicleId().vehicleId;
    //bind tabs
    $('button[data-bs-toggle="tab"]').on('show.bs.tab', function (e) {
        switch (e.target.id) {
            case "servicerecord-tab":
                getVehicleServiceRecords(vehicleId);
                break;
            case "notes-tab":
                getVehicleNotes(vehicleId);
                break;
            case "gas-tab":
                getVehicleGasRecords(vehicleId);
                break;
            case "accident-tab":
                getVehicleCollisionRecords(vehicleId);
                break;
            case "tax-tab":
                getVehicleTaxRecords(vehicleId);
                break;
            case "report-tab":
                getVehicleReport(vehicleId);
                break;
            case "reminder-tab":
                getVehicleReminders(vehicleId);
                break;
            case "upgrade-tab":
                getVehicleUpgradeRecords(vehicleId);
                break;
            case "supply-tab":
                getVehicleSupplyRecords(vehicleId);
                break;
            case "plan-tab":
                getVehiclePlanRecords(vehicleId);
                break;
            case "odometer-tab":
                getVehicleOdometerRecords(vehicleId);
                break;
            case "inspection-tab":
                getVehicleInspectionRecords(vehicleId);
                break;
            case "equipment-tab":
                getVehicleEquipmentRecords(vehicleId);
                break;
        }
        $(`.lubelogger-tab #${e.target.id}`).addClass('active');
        $(`.lubelogger-mobile-nav #${e.target.id}`).addClass('active');
        if (e.relatedTarget != null) {
            switch (e.relatedTarget.id) { //clear out previous tabs with grids in them to help with performance
                case "servicerecord-tab":
                    $("#servicerecord-tab-pane").html("");
                    break;
                case "gas-tab":
                    $("#gas-tab-pane").html("");
                    break;
                case "accident-tab":
                    $("#accident-tab-pane").html("");
                    break;
                case "tax-tab":
                    $("#tax-tab-pane").html("");
                    break;
                case "report-tab":
                    $("#report-tab-pane").html("");
                    break;
                case "reminder-tab":
                    $("#reminder-tab-pane").html("");
                    break;
                case "upgrade-tab":
                    $("#upgrade-tab-pane").html("");
                    break;
                case "notes-tab":
                    $("#notes-tab-pane").html("");
                    break;
                case "supply-tab":
                    $("#supply-tab-pane").html("");
                    break;
                case "plan-tab":
                    $("#plan-tab-pane").html("");
                    break;
                case "odometer-tab":
                    $("#odometer-tab-pane").html("");
                    break;
                case "inspection-tab":
                    $("#inspection-tab-pane").html("");
                    break;
                case "equipment-tab":
                    $("#equipment-tab-pane").html("");
                    break;
            }
            $(`.lubelogger-tab #${e.relatedTarget.id}`).removeClass('active');
            $(`.lubelogger-mobile-nav #${e.relatedTarget.id}`).removeClass('active');
        }
        setBrowserHistory('tab', getTabNameForURL(e.target.id));
        bindTabEvents(e.target.id);
    });
    loadDefaultTab();
    //bind to browser pop state
    window.addEventListener('popstate', function (event) {
        hideActiveModal();
        loadDefaultTab();
    });
});

function getVehicleNotes(vehicleId) {
    $.get(`/Vehicle/GetNotesByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#notes-tab-pane").html(data);
            restoreScrollPosition();
        }
    });
}
function getVehicleServiceRecords(vehicleId) {
    $.get(`/Vehicle/GetServiceRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#servicerecord-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehiclePlanRecords(vehicleId) {
    $.get(`/Vehicle/GetPlanRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#plan-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleOdometerRecords(vehicleId) {
    $.get(`/Vehicle/GetOdometerRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#odometer-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleSupplyRecords(vehicleId) {
    $.get(`/Vehicle/GetSupplyRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#supply-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleUpgradeRecords(vehicleId) {
    $.get(`/Vehicle/GetUpgradeRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#upgrade-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleGasRecords(vehicleId) {
    $.get(`/Vehicle/GetGasRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#gas-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleCollisionRecords(vehicleId) {
    $.get(`/Vehicle/GetCollisionRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#accident-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleTaxRecords(vehicleId) {
    $.get(`/Vehicle/GetTaxRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#tax-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleReminders(vehicleId) {
    $.get(`/Vehicle/GetReminderRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#reminder-tab-pane").html(data);
            const url = new URL(window.location.href);
            if (url.searchParams.get("action") === "new-reminder") {
                const chosenTemplate = url.searchParams.get("template");
                url.searchParams.delete("template");
                url.searchParams.delete("action");
                history.replaceState(history.state, "", url);
                showAddReminderModal(undefined, chosenTemplate);
            }
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleInspectionRecords(vehicleId) {
    $.get(`/Vehicle/GetInspectionRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#inspection-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleEquipmentRecords(vehicleId) {
    $.get(`/Vehicle/GetEquipmentRecordsByVehicleId?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#equipment-tab-pane").html(data);
            restoreScrollPosition();
            getVehicleHaveImportantReminders(vehicleId);
        }
    });
}
function getVehicleReport(vehicleId) {
    $.get(`/Vehicle/GetReportPartialView?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#report-tab-pane").html(data);
            getVehicleHaveImportantReminders(vehicleId);
        }
    })
}
function editVehicle(vehicleId) {
    $.get(`/Vehicle/GetEditVehiclePartialViewById?vehicleId=${vehicleId}`, function (data) {
        if (data) {
            $("#editVehicleModalContent").html(data);
            initTagSelector($("#inputTag"), true);
            initDatePicker($('#inputPurchaseDate'));
            initDatePicker($('#inputSoldDate'));
            $('#editVehicleModal').modal('show');
        }
    });
}
function hideEditVehicleModal() {
    $('#editVehicleModal').modal('hide');
}
function deleteVehicle(vehicleId) {
    confirmDelete("This will also delete all data tied to this vehicle. Deleted Vehicles and their associated data cannot be restored.", (result) => {
        if (result.isConfirmed) {
            $.post('/Vehicle/DeleteVehicle', { vehicleId: vehicleId }, function (data) {
                if (data.success) {
                    window.location.href = '/Home';
                } else {
                    errorToast(data.message);
                }
            })
        }
    });
}
function showAddReminderModal(reminderModalInput, preset) {
    if (reminderModalInput != undefined) {
        reminderModalInput['createdFromRecord'] = true;
        reminderModalInput['vehicleId'] = GetVehicleId().vehicleId;
        $.post('/Vehicle/GetAddReminderRecordPartialView', { reminderModel: reminderModalInput }, function (data) {
            $("#reminderRecordModalContent").html(data);
            mountDriverMessage();
            initDatePicker($('#reminderDate'), true);
            initTagSelector($("#reminderRecordTag"));
            $("#reminderRecordModal").modal("show");
        });
    } else {
        let blankReminderModal = { vehicleId: GetVehicleId().vehicleId };
        $.post('/Vehicle/GetAddReminderRecordPartialView', { reminderModel: blankReminderModal }, function (data) {
            $("#reminderRecordModalContent").html(data);
            addOnwardTemplates(preset);
            mountDriverMessage();
            initDatePicker($('#reminderDate'), true);
            initTagSelector($("#reminderRecordTag"));
            $("#reminderRecordModal").modal("show");
        });
    }
}
let onwardBellTimer, onwardBellRequest;
function getVehicleHaveImportantReminders(vehicleId) {
    clearTimeout(onwardBellTimer);
    if (onwardBellRequest) onwardBellRequest.abort();
    onwardBellTimer = setTimeout(function () {
        onwardBellRequest = $.get(`/Vehicle/GetVehicleHaveUrgentOrPastDueReminders?vehicleId=${vehicleId}`, function (data) {
            if (data) {
                $(".reminderBell").removeClass("bi-bell");
                $(".reminderBell").addClass("bi-bell-fill");
                $(".reminderBell").addClass("text-warning");
                $(".reminderBellDiv").addClass("bell-shake");
            } else {
                $(".reminderBellDiv").removeClass("bell-shake");
                $(".reminderBell").removeClass("bi-bell-fill");
                $(".reminderBell").addClass("bi-bell");
                $(".reminderBell").removeClass("text-warning");
            }
        });
    }, 60);
}
function moveRecord(recordId, source, dest) {
    $("#workAroundInput").show();
    var friendlySource = "";
    var friendlyDest = "";
    var hideModalCallBack;
    var refreshDataCallBack;
    switch (source) {
        case "ServiceRecord":
            friendlySource = "Service Records";
            hideModalCallBack = hideAddServiceRecordModal;
            refreshDataCallBack = getVehicleServiceRecords;
            break;
        case "RepairRecord":
            friendlySource = "Repairs";
            hideModalCallBack = hideAddCollisionRecordModal;
            refreshDataCallBack = getVehicleCollisionRecords;
            break;
        case "UpgradeRecord":
            friendlySource = "Upgrades";
            hideModalCallBack = hideAddUpgradeRecordModal;
            refreshDataCallBack = getVehicleUpgradeRecords;
            break;
    }
    switch (dest) {
        case "ServiceRecord":
            friendlyDest = "Service Records";
            break;
        case "RepairRecord":
            friendlyDest = "Repairs";
            break;
        case "UpgradeRecord":
            friendlyDest = "Upgrades";
            break;
    }
    Swal.fire({
        title: "Confirm Move?",
        text: `Move this record from ${friendlySource} to ${friendlyDest}?`,
        showCancelButton: true,
        confirmButtonText: "Move",
        confirmButtonColor: "#dc3545"
    }).then((result) => {
        if (result.isConfirmed) {
            $.post('/Vehicle/MoveRecord', { recordId: recordId, source: source, destination: dest }, function (data) {
                if (data.success) {
                    hideModalCallBack();
                    successToast("Record Moved");
                    var vehicleId = GetVehicleId().vehicleId;
                    refreshDataCallBack(vehicleId);
                } else {
                    errorToast(data.message);
                    $("#workAroundInput").hide();
                }
            });
        } else {
            $("#workAroundInput").hide();
        }
    });
}
function loadSelectedRecurringReminder() {
    if (recurringReminderRecordId != undefined && recurringReminderRecordId.length > 0) {
        if (recurringReminderRecordId.length > 1) {
            //multiple reminders
            $('#multipleRemindersCheck').prop('checked', true);
            $('#multipleRemindersCheck').trigger('change');
            recurringReminderRecordId.map(x => {
                $(`#recurringReminder_${x}`).prop('checked', true);
            });
        }
        else if (recurringReminderRecordId.length == 1) {
            $("#recurringReminderInput").val(recurringReminderRecordId[0]);
        }
    }
}
function showRecurringReminderSelector(descriptionFieldName, noteFieldName) {
    $.get(`/Vehicle/GetRecurringReminderRecordsByVehicleId?vehicleId=${GetVehicleId().vehicleId}`, function (data) {
        if (data) {
            //prompt user to select a recurring reminder
            Swal.fire({
                title: 'Select Recurring Reminder',
                html: data,
                confirmButtonText: 'Select',
                focusConfirm: false,
                didRender: () => {
                    loadSelectedRecurringReminder();
                },
                preConfirm: () => {
                    //validate
                    var selectedRecurringReminderData = getAndValidateSelectedRecurringReminder();
                    if (selectedRecurringReminderData.hasError) {
                        Swal.showValidationMessage(`You must select a recurring reminder`);
                    }
                    return { selectedRecurringReminderData }
                },
            }).then(function (result) {
                if (result.isConfirmed) {
                    if (result.value.selectedRecurringReminderData.isClear) {
                        recurringReminderRecordId = [];
                        return;
                    }
                    recurringReminderRecordId = result.value.selectedRecurringReminderData.ids;
                    let descriptionField = $(`#${descriptionFieldName}`);
                    let noteField = $(`#${noteFieldName}`);
                    if (descriptionField.length > 0) {
                        let descriptionFieldText = result.value.selectedRecurringReminderData.text.join(', ');
                        descriptionField.val(descriptionFieldText);
                    }
                    if (noteField.length > 0 && result.value.selectedRecurringReminderData.text.length > 1) {
                        result.value.selectedRecurringReminderData.text.map(x => {
                            noteField.append(`- ${x}\r\n`);
                        });
                    }
                }
            });
        } else {
            errorToast(genericErrorMessage());
        }
    })
}
function editMultipleRecords(ids, dataType) {
    if (ids.length < 2) {
        return;
    }
    $.post('/Vehicle/GetGenericRecordModal', { recordIds: ids, dataType: dataType }, function (data) {
        if (data) {
            $("#genericRecordEditModalContent").html(data);
            initDatePicker($('#genericRecordDate'));
            initTagSelector($("#genericRecordTag"));
            $("#genericRecordEditModal").modal('show');
        }
    });
}
function hideGenericRecordModal() {
    $("#genericRecordEditModal").modal('hide');
}
function saveGenericRecord() {
    //get values
    var formValues = getAndValidateGenericRecordValues();
    //validate
    if (formValues.hasError) {
        errorToast("Please check the form data");
        return;
    }
    var refreshDataCallBack;
    switch (formValues.dataType) {
        case "ServiceRecord":
            refreshDataCallBack = getVehicleServiceRecords;
            break;
        case "RepairRecord":
            refreshDataCallBack = getVehicleCollisionRecords;
            break;
        case "UpgradeRecord":
            refreshDataCallBack = getVehicleUpgradeRecords;
            break;
    }
    //save to db.
    $.post('/Vehicle/EditMultipleRecords', { genericRecordEditModel: formValues }, function (data) {
        if (data.success) {
            successToast(formValues.recordIds.length > 1 ? "Records Updated" : "Record Updated.");
            hideGenericRecordModal();
            refreshDataCallBack(GetVehicleId().vehicleId);
        } else {
            errorToast(data.message);
        }
    })
}
function getAndValidateGenericRecordValues() {
    var genericDate = $("#genericRecordDate").val();
    var genericMileage = $("#genericRecordMileage").val();
    var genericMileageToParse = parseInt(globalParseFloat($("#genericRecordMileage").val())).toString();
    var genericDescription = $("#genericRecordDescription").val();
    var genericCost = $("#genericRecordCost").val();
    var genericNotes = $("#genericRecordNotes").val();
    var genericTags = $("#genericRecordTag").val();
    var genericExtraFields = getAndValidateExtraFields();
    //validation
    var hasError = false;
    if (genericMileage.trim() != '' && (isNaN(genericMileageToParse) || parseInt(genericMileageToParse) < 0)) {
        hasError = true;
        $("#genericRecordMileage").addClass("is-invalid");
    } else {
        $("#genericRecordMileage").removeClass("is-invalid");
    }
    if (genericCost.trim() != '' && !isValidMoney(genericCost)) {
        hasError = true;
        $("#genericRecordCost").addClass("is-invalid");
    } else {
        $("#genericRecordCost").removeClass("is-invalid");
    }
    return {
        hasError: hasError,
        dataType: getGenericRecordEditModelData().dataType,
        recordIds: recordsToEdit,
        editRecord: {
            date: genericDate,
            mileage: genericMileageToParse,
            description: genericDescription,
            cost: genericCost,
            notes: genericNotes,
            tags: genericTags,
            extraFields: genericExtraFields.extraFields
        }
    }
}
function getRecordsDeltaStats(recordIds) {
    if (recordIds.length < 2) {
        return;
    }
    var odometerReadings = [];
    var dateReadings = [];
    var costReadings = [];
    //get all of the odometer readings
    recordIds.map(x => {
        var odometerReading = parseInt($(`tr[data-rowId='${x}'] td[data-column='odometer']`).text());
        if (!isNaN(odometerReading)) {
            odometerReadings.push(odometerReading);
        }
        var dateReading = parseInt($(`tr[data-rowId=${x}] td[data-column='date']`).attr('data-date'));
        if (!isNaN(dateReading)) {
            dateReadings.push(dateReading);
        }
        var costReading = globalParseFloat($(`tr[data-rowId='${x}'] td[data-column='cost']`).text());
        if (costReading > 0) {
            costReadings.push(costReading);
        }
    });
    //get max stats
    var maxOdo = odometerReadings.length > 0 ? odometerReadings.reduce((a, b) => a > b ? a : b) : 0;
    var maxDate = dateReadings.length > 0 ? dateReadings.reduce((a, b) => a > b ? a : b) : 0;
    //get min stats
    var minOdo = odometerReadings.length > 0 ? odometerReadings.reduce((a, b) => a < b ? a : b) : 0;
    var minDate = dateReadings.length > 0 ? dateReadings.reduce((a, b) => a < b ? a : b) : 0;
    //get sum of costs
    var costSum = costReadings.length > 0 ? costReadings.reduce((a, b) => a + b) : 0;
    var diffOdo = maxOdo - minOdo;
    var diffDate = maxDate - minDate;
    var divisibleCount = recordIds.length - 1;
    var averageOdo = diffOdo > 0 ? (diffOdo / divisibleCount).toFixed(2) : '0';
    var averageDays = diffDate > 0 ? Math.floor((diffDate / divisibleCount) / 8.64e7) : '0';
    var averageSum = costSum > 0 ? (costSum / recordIds.length).toFixed(2) : '0';
    costSum = costSum.toFixed(2);
    Swal.fire({
        title: "Record Statistics",
        html: `<p>Average Distance Traveled between Records: ${globalFloatToString(averageOdo)}</p>
                <br />
                <p>Average Days between Records: ${averageDays}</p>
                <br />
                <p>Total Cost: ${globalAppendCurrency(globalFloatToString(costSum))}</p>
                <br />
                <p>Average Cost: ${globalAppendCurrency(globalFloatToString(averageSum))}</p>`
        ,
        icon: "info"
    });
}
function GetAdjustedOdometer(id, odometerInput) {
    //if editing an existing record or vehicle does not have odometer adjustment or input is NaN then just return the original input.
    if (id > 0 || !GetVehicleId().hasOdometerAdjustment || isNaN(odometerInput)) {
        return odometerInput;
    }
    //apply odometer adjustments first.
    var adjustedOdometer = parseInt(odometerInput) + parseInt(GetVehicleId().odometerDifference);
    //apply odometer multiplier.
    adjustedOdometer *= globalParseFloat(GetVehicleId().odometerMultiplier);
    return adjustedOdometer.toFixed(0);
}
function adjustRecordsOdometer(ids, source) {
    if (ids.length == 0) {
        return;
    }
    $("#workAroundInput").show();
    var friendlySource = "";
    var refreshDataCallBack;
    var recordVerbiage = ids.length > 1 ? `these ${ids.length} records` : "this record";
    switch (source) {
        case "ServiceRecord":
            friendlySource = "Service Records";
            refreshDataCallBack = getVehicleServiceRecords;
            break;
        case "RepairRecord":
            friendlySource = "Repairs";
            refreshDataCallBack = getVehicleCollisionRecords;
            break;
        case "UpgradeRecord":
            friendlySource = "Upgrades";
            refreshDataCallBack = getVehicleUpgradeRecords;
            break;
        case "OdometerRecord":
            friendlySource = "Odometer Records";
            refreshDataCallBack = getVehicleOdometerRecords;
            break;
        case "GasRecord":
            friendlySource = "Fuel Records";
            refreshDataCallBack = getVehicleGasRecords;
            break;
    }

    Swal.fire({
        title: "Adjust Odometer?",
        text: `Apply Odometer Adjustments to ${recordVerbiage}?`,
        showCancelButton: true,
        confirmButtonText: "Adjust",
        confirmButtonColor: "#dc3545"
    }).then((result) => {
        if (result.isConfirmed) {
            saveScrollPosition();
            $.post('/Vehicle/AdjustRecordsOdometer', { recordIds: ids, vehicleId: GetVehicleId().vehicleId, importMode: source }, function (data) {
                if (data.success) {
                    successToast(`${ids.length} Record(s) Updated`);
                    var vehicleId = GetVehicleId().vehicleId;
                    refreshDataCallBack(vehicleId);
                } else {
                    errorToast(data.message);
                    $("#workAroundInput").hide();
                }
            });
        } else {
            $("#workAroundInput").hide();
        }
    });
}
function showMultipleRemindersSelector() {
    if ($("#multipleRemindersCheck").is(":checked")) {
        $("#recurringMultipleReminders").show();
        $("#recurringReminderInput").hide();
    } else {
        $("#recurringMultipleReminders").hide();
        $("#recurringReminderInput").show();
    }
}
function getAndValidateSelectedRecurringReminder() {
    if ($("#multipleRemindersCheck").is(":checked")) {
        //validate multiple reminders
        let selectedRecurringRemindersArray = [];
        $("#recurringMultipleReminders :checked").map(function () {
            selectedRecurringRemindersArray.push({
                value: this.value,
                text: $(this).attr("data-description")
            });
        });
        if (selectedRecurringRemindersArray.length == 0) {
            return {
                hasError: true,
                ids: [],
                text: '',
                isClear: false
            }
        } else {
            return {
                hasError: false,
                ids: selectedRecurringRemindersArray.map(x=>x.value),
                text: selectedRecurringRemindersArray.map(x => x.text),
                isClear: false
            }
        }
    } else {
        //validate single reminder
        let selectedRecurringReminder = $("#recurringReminderInput").val();
        let selectedRecurringReminderText = $("#recurringReminderInput option:selected").attr("data-description");
        if (!selectedRecurringReminder || parseInt(selectedRecurringReminder) == 0) {
            return {
                hasError: true,
                ids: [],
                text: '',
                isClear: false
            }
        } else {
            return {
                hasError: false,
                ids: [selectedRecurringReminder],
                text: [selectedRecurringReminderText],
                isClear: parseInt(selectedRecurringReminder) == -1
            }
        }
    }
}
function getLastOdometerReadingAndIncrement(odometerFieldName) {
    $.get(`/Vehicle/GetMaxMileage?vehicleId=${GetVehicleId().vehicleId}`, function (currentOdometer) {
        let additionalHtml = isNaN(currentOdometer) || currentOdometer == 0 ? '' : `<span>Current Odometer: ${currentOdometer}</span><br/>`;
        Swal.fire({
            title: 'Increment Last Reported Odometer Reading',
            html: `${additionalHtml}
                            <input type="text" inputmode="decimal" id="inputOdometerIncrement" class="swal2-input" placeholder="Increment" onkeydown="handleSwalEnter(event)">
              `,
            confirmButtonText: 'Add',
            focusConfirm: false,
            preConfirm: () => {
                const odometerIncrement = parseInt(globalParseFloat($("#inputOdometerIncrement").val()));
                if (isNaN(odometerIncrement) || odometerIncrement < 0) {
                    Swal.showValidationMessage(`Please enter a positive amount to increment or 0 to use current odometer`);
                }
                return { odometerIncrement }
            },
        }).then(function (result) {
            if (result.isConfirmed) {
                var amountToIncrement = result.value.odometerIncrement;
                    var newAmount = currentOdometer + amountToIncrement;
                    if (!isNaN(newAmount)) {
                        var odometerField = $(`#${odometerFieldName}`);
                        if (odometerField.length > 0) {
                            odometerField.val(newAmount);
                        } else {
                            errorToast(genericErrorMessage());
                        }
                    } else {
                        errorToast(genericErrorMessage());
                    }
            }
        });
    });
}

function showGlobalSearch() {
    $('#globalSearchModal').modal('show');
    restoreGlobalSearchSettings();
}
function hideGlobalSearch() {
    $('#globalSearchModal').modal('hide');
}
function saveGlobalSearchSettings() {
    let globalSearchSettings = {
        incrementalSearch: $('#globalSearchAutoSearchCheck').is(':checked'),
        caseSensitive: $('#globalSearchCaseSensitiveCheck').is(':checked')
    };
    localStorage.setItem('globalSearchSettings', JSON.stringify(globalSearchSettings));
}
function restoreGlobalSearchSettings() {
    let globalSearchSettings = localStorage.getItem('globalSearchSettings');
    if (globalSearchSettings != null) {
        let parsedGlobalSearchSettings = JSON.parse(globalSearchSettings);
        $('#globalSearchAutoSearchCheck').attr('checked', parsedGlobalSearchSettings.incrementalSearch);
        $('#globalSearchCaseSensitiveCheck').attr('checked', parsedGlobalSearchSettings.caseSensitive);
    }
}
function performGlobalSearch() {
    var searchQuery = $('#globalSearchInput').val();
    if (searchQuery.trim() == '') {
        $('#globalSearchInput').addClass('is-invalid');
    } else {
        $('#globalSearchInput').removeClass('is-invalid');
    }
    let caseSensitiveSearch = $("#globalSearchCaseSensitiveCheck").is(':checked');
    saveGlobalSearchSettings();
    $.post('/Vehicle/SearchRecords', { vehicleId: GetVehicleId().vehicleId, searchQuery: searchQuery, caseSensitive: caseSensitiveSearch }, function (data) {
        $('#globalSearchModalResults').html(data);
    });
}
function handleGlobalSearchKeyPress(event) {
    if ($('#globalSearchAutoSearchCheck').is(':checked')) {
        setDebounce(performGlobalSearch);
    } else if (event.keyCode == 13) {
        performGlobalSearch();
    }
}

function loadGlobalSearchResult(recordId, recordType) {
    hideGlobalSearch();
    $.post(`/Vehicle/CheckRecordExist?vehicleId=${GetVehicleId().vehicleId}&importMode=${recordType}&recordId=${recordId}`, function (data) {
        if (data.success) {
            switch (recordType) {
                case "ServiceRecord":
                    if ($('#servicerecord-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#servicerecord-tab').tab('show');
                    waitForElement('#serviceRecordModalContent', showEditServiceRecordModal, recordId);
                    break;
                case "RepairRecord":
                    if ($('#accident-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#accident-tab').tab('show');
                    waitForElement('#collisionRecordModalContent', showEditCollisionRecordModal, recordId);
                    break;
                case "UpgradeRecord":
                    if ($('#upgrade-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#upgrade-tab').tab('show');
                    waitForElement('#upgradeRecordModalContent', showEditUpgradeRecordModal, recordId);
                    break;
                case "TaxRecord":
                    if ($('#tax-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#tax-tab').tab('show');
                    waitForElement('#taxRecordModalContent', showEditTaxRecordModal, recordId);
                    break;
                case "SupplyRecord":
                    if ($('#supply-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#supply-tab').tab('show');
                    waitForElement('#supplyRecordModalContent', showEditSupplyRecordModal, recordId);
                    break;
                case "NoteRecord":
                    if ($('#notes-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#notes-tab').tab('show');
                    waitForElement('#noteModalContent', showEditNoteModal, recordId);
                    break;
                case "OdometerRecord":
                    if ($('#odometer-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#odometer-tab').tab('show');
                    waitForElement('#odometerRecordModalContent', showEditOdometerRecordModal, recordId);
                    break;
                case "ReminderRecord":
                    if ($('#reminder-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#reminder-tab').tab('show');
                    waitForElement('#reminderRecordModalContent', showEditReminderRecordModal, recordId);
                    break;
                case "GasRecord":
                    if ($('#gas-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#gas-tab').tab('show');
                    waitForElement('#gasRecordModalContent', showEditGasRecordModal, recordId);
                    break;
                case "PlanRecord":
                    if ($('#plan-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#plan-tab').tab('show');
                    waitForElement('#planRecordModalContent', showEditPlanRecordModal, recordId);
                    break;
                case "InspectionRecord":
                    if ($('#inspection-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#inspection-tab').tab('show');
                    waitForElement("#inspectionRecordModalContent", showEditInspectionRecordModal, recordId);
                    break;
                case "EquipmentRecord":
                    if ($('#equipment-tab').hasClass('d-none')) {
                        errorToast(`${recordType} Tab Not Enabled`);
                        return;
                    }
                    $('#equipment-tab').tab('show');
                    waitForElement("#equipmentRecordModalContent", showEditEquipmentRecordModal, recordId);
                    break;
            }
        } else {
            errorToast(data.message);
        }
    })
}
function loadDefaultTab() {
    //check if tab param exists
    let userDefaultTab = getDefaultTabName();
    let tabFromURL = getTabNameFromURL(userDefaultTab);
    waitForElement(`#${tabFromURL}`, () => { $(`#${tabFromURL}`).tab('show'); }, '');
}
function getDefaultTabName() {
    var defaultTab = GetDefaultTab().tab;
    switch (defaultTab) {
        case "ServiceRecord":
            return 'servicerecord';
            break;
        case "NoteRecord":
            return 'notes';
            break;
        case "GasRecord":
            return 'gas';
            break;
        case "RepairRecord":
            return 'accident';
            break;
        case "TaxRecord":
            return 'tax';
            break;
        case "Dashboard":
            return 'report';
            break;
        case "ReminderRecord":
            return 'reminder';
            break;
        case "UpgradeRecord":
            return 'upgrade';
            break;
        case "SupplyRecord":
            return 'supply';
            break;
        case "PlanRecord":
            return 'plan';
            break;
        case "OdometerRecord":
            return 'odometer';
            break;
        case "InspectionRecord":
            return 'inspection';
            break;
        case "EquipmentRecord":
            return 'equipment';
            break;
    }
}
function setLastOdometer(mileageInputId) {
    $.get(`/Vehicle/GetMaxMileage?vehicleId=${GetVehicleId().vehicleId}`, function (data) {
        if (isNaN(data)) {
            return;
        }
        $(`#${mileageInputId}`).val(data);
    });
}
// Only mount on a new, blank reminder. Leave edits and service history intact.
function addOnwardTemplates(preset) {
    const modal = document.getElementById('reminderRecordModalContent');
    const description = modal.querySelector('#reminderDescription');
    const notes = modal.querySelector('#reminderNotes');
    if (!description || !notes || modal.querySelector('#onwardService')) return;

    const services = onwardServices;
    const panel = document.createElement('div');
    panel.className = 'border rounded p-3 mb-3';
    panel.innerHTML = `
        <label for="onwardService" class="form-label fw-semibold">Onward service templates</label>
        <select id="onwardService" class="form-select mb-2"><option value="">Choose a service</option></select>
        <input class="form-control mb-2" aria-label="Shop address or booking link" placeholder="Shop address or booking link">
        <p class="small mb-2" aria-live="polite"></p>
        <button type="button" class="btn btn-sm btn-outline-success" disabled>Apply template</button>
        <div class="form-text">Set the date or mileage below using the vehicle’s maintenance schedule.</div>`;
    const select = panel.querySelector('select');
    const apply = panel.querySelector('button');
    const preview = panel.querySelector('p');
    panel.querySelector('input').value = onwardLocation();
    services.forEach(([title], i) => select.add(new Option(title, String(i))));
    select.onchange = () => {
        apply.disabled = !select.value;
        preview.textContent = services[select.value]?.[1] || '';
    };
    apply.onclick = () => {
        const service = services[select.value];
        if (!service) return;
        if ((description.value.trim() || notes.value.trim()) &&
            !window.confirm('Replace the reminder description and notes with this template?')) return;
        const shop = panel.querySelector('input').value.trim();
        description.value = service[0];
        notes.value = 'Why: ' + service[1] + (shop ? '\nWhere: ' + shop : '');
        for (const field of [description, notes]) {
            field.dispatchEvent(new Event('input', { bubbles: true }));
            field.dispatchEvent(new Event('change', { bubbles: true }));
        }
        preview.textContent = 'Set the timing below and review the driver message.';
    };
    (modal.querySelector('.modal-body') || modal).prepend(panel);
    if (preset && services[preset] && /^\d+$/.test(preset)) {
        select.value = preset;
        select.onchange();
        apply.click();
    }
}

function onwardMessage(service, notes, metric, date, reading, unit) {
    const title = service.trim();
    if (!title || !['Date', 'Odometer', 'Both'].includes(metric)) return '';
    const targets = [];
    if (metric !== 'Odometer') {
        if (!date.trim()) return '';
        targets.push(date.trim());
    }
    if (metric !== 'Date') {
        if (!reading.trim() || !Number.isFinite(globalParseFloat(reading)) || globalParseFloat(reading) <= 0) return '';
        targets.push(reading.trim() + ' ' + unit);
    }
    // Only include lines expressly marked for drivers. Private shop notes stay out.
    const reason = notes.match(/^Why:[ \t]*(.+)$/im)?.[1]?.trim();
    const place = notes.match(/^Where:[ \t]*(.+)$/im)?.[1]?.trim();
    if (!reason || !place) return '';
    const when = targets.join(' or ') + (targets.length === 2 ? ', whichever comes first' : '');
    return [title, 'When: By ' + when, 'Where: ' + place, 'Why: ' + reason].join('\n');
}

function mountDriverMessage() {
    const modal = document.getElementById('reminderRecordModalContent');
    if (!modal || modal.querySelector('#onwardDriver')) return;
    const box = document.createElement('details');
    box.id = 'onwardDriver';
    box.open = true;
    box.className = 'border rounded p-3 mt-3';
    box.innerHTML = `
        <summary class="fw-semibold">Preview driver reminder</summary>
        <p class="small mt-2">Only the description, timing and lines beginning with “Where:” and “Why:” will be shared. Check the details before copying.</p>
        <textarea class="form-control mb-2" aria-label="Message for driver" rows="6" readonly></textarea>
        <button type="button" class="btn btn-success btn-sm">Copy driver message</button>
        <span role="status" class="small ms-2"></span>`;
    const message = box.querySelector('textarea');
    const button = box.querySelector('button');
    const status = box.querySelector('span');
    const field = selector => modal.querySelector(selector)?.value || '';
    function refresh() {
        const unit = GetVehicleId().useEngineHours ? 'hours' : (getGlobalConfig().useMPG ? 'mi' : 'km');
        message.value = onwardMessage(field('#reminderDescription'), field('#reminderNotes'),
            field('#reminderOptions input[type=radio]:checked'), field('#reminderDate'), field('#reminderMileage'), unit);
        button.disabled = !message.value;
        status.textContent = message.value ? '' : 'Set the service and timing, then add Why: and Where: lines to the notes.';
    }
    refresh();
    box.ontoggle = () => { if (box.open) refresh(); };
    button.onclick = async () => {
        refresh();
        if (!message.value) return;
        try {
            await navigator.clipboard.writeText(message.value);
            status.textContent = 'Copied. Paste into a text or email.';
        } catch {
            message.focus();
            message.select();
            status.textContent = 'Use Copy to copy the selected message.';
        }
    };
    (modal.querySelector('.modal-body') || modal).append(box);
    $(modal).off('.onwardPreview').on('input.onwardPreview change.onwardPreview changeDate.onwardPreview click.onwardPreview', event => {
        if (box.open && !box.contains(event.target)) refresh();
    });
}

// Local, explicit technician handoff. No plate, VIN, notes or outbound messages.
function onwardTechHandoff() {
    const pane = document.getElementById('reminder-tab-pane');
    const lines = [];
    for (const row of pane.querySelectorAll('tbody tr[data-rowid]')) {
        if (!row.getClientRects().length) continue;
        const cell = key => row.querySelector('[data-column="' + key + '"]')?.textContent.trim().replace(/\s+/g, ' ') || '';
        const date = cell('date'), distance = cell('odometer');
        lines.push([cell('urgency'), cell('description') || 'Reminder',
            date && date !== '---' ? 'Due ' + date : '',
            distance && distance !== '---' ? 'Odometer ' + distance : ''].filter(Boolean).join(' · '));
    }
    if (!lines.length) return Swal.fire({titleText:'No reminders in view',text:'Clear the filters or add a reminder first.'});
    const label = document.querySelector('[data-ow-tech-vehicle]')?.dataset.owTechVehicle || 'Vehicle';
    return Swal.fire({
        titleText:'Technician handoff',
        text:'Review the visible reminders before copying. Nothing is sent.',
        input:'textarea', inputValue:[label, ...lines.map(line => '• ' + line)].join('\n'),
        inputAttributes:{'aria-label':'Internal reminder summary', rows:'7'},
        showCancelButton:true, confirmButtonText:'Copy handoff',
        preConfirm: async value => {
            if (!value.trim()) return Swal.showValidationMessage('Enter a summary first.');
            try { await navigator.clipboard.writeText(value); }
            catch {
                Swal.getInput().select();
                Swal.showValidationMessage('Copy the selected text manually.');
                return false;
            }
            return true;
        }
    }).then(result => {
        if (result.isConfirmed) Swal.fire({toast:true,position:'top',titleText:'Handoff copied',showConfirmButton:false,timer:1600});
    });
}
