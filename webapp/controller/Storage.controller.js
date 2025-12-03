sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/model/resource/ResourceModel",
    "demoaudit/zylaudit/model/models",
    "sap/ui/core/Fragment"
], (Controller, JSONModel, MessageToast, MessageBox, ResourceModel, Models, Fragment) => {
    "use strict";

    return Controller.extend("demoaudit.zylaudit.controller.Storage", {
        onInit() {
            var oModel = this.getOwnerComponent().getModel();
            this.getView().setModel(oModel);
            $.sap.YardNo = "";
            $.sap.Lang = "";
            this._bEquipmentChanged = false;
            this._getYard().then(() => {
                this._getStorageBinDetails($.sap.YardNo);
            });
            var oList = this.byId("binList");
            oList.attachUpdateFinished(this._onListUpdateFinished, this);
            this.byId("auditConfirm").setEnabled(false);
            this.byId("auditChange").setEnabled(false);
            this.getView().setModel(Models.createMainModel(), "mainModel"); // Create MainModel
        },

        _onListUpdateFinished: function (oEvent) {
            var oList = oEvent.getSource();
            var aItems = oList.getItems();
            if (aItems && aItems.length) {
                var oFirstItem = aItems[0];
                // Visually select first row
                oList.setSelectedItem(oFirstItem, true);   // fires selectionChange
                // Manually call your detail loading logic
                this.onSelectBin({
                    getParameter: function () {
                        return oFirstItem;
                    }
                });
            }
        },

        _getYard: function () {
            return new Promise((fnResolve, fnReject) => {
                var that = this;
                var oModel = this.getView().getModel();
                oModel.callFunction("/GET_YARD", {
                    method: "POST",
                    success: function (oData, oResponse) {
                        var yard = oData.Yard;
                        var lang = oData.Lang;
                        that.getView().byId("YardNumber").setValue(yard);
                        $.sap.YardNo = yard;
                        $.sap.Lang = lang;
                        var i18nModel = new ResourceModel({
                            bundleName: "demoaudit.zylaudit.i18n.i18n" + "_" + $.sap.Lang,
                            supportedLocales: [""],
                            fallbackLocale: ""
                        });
                        that.getView().setModel(i18nModel, "i18n");
                        fnResolve();
                    }.bind(this),
                    error: function (oError) {
                        fnReject();
                    },

                });
            })
        },

        _getStorageBinDetails: function (sYard) {
            var oModel = this.getView().getModel();
            // Create a local JSON model for the bins
            var oBinModel = new JSONModel();
            var that = this;
            var aFilters = [];
            aFilters.push(new sap.ui.model.Filter("Yard", sap.ui.model.FilterOperator.EQ, sYard));
            // Read from OData using filters
            oModel.read("/StoargeBinDetailsSet", {
                filters: aFilters,
                success: function (oData) {
                    var aBins = oData.results || [];
                    // Store both the full and display arrays
                    oBinModel.setData({
                        AllBins: aBins,              // the original, never changed
                        DisplayedBins: aBins.slice() // a shallow copy for the UI
                    });
                    that.getView().setModel(oBinModel, "bins"); // optional, or set default model


                },
                error: function (oError) {
                    sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("errorLoadingBins"));
                    console.error(oError);
                }
            });
        },

        onSearchBins: function () {
            var oView = this.getView();
            var oModel = this.getView().getModel();
            var that = this;
            // Get filter values from inputs
            var sStorageType = this.getView().byId("StorageType").getValue();
            var sStorageSection = this.getView().byId("StorageSection").getValue();
            var sStorageBin = this.getView().byId("StorageBin").getValue();
            // var sStorageBinType = this.getView().byId("StorageBinType").getValue();

            // Build OData filters
            var aFilters = [];

            if (sStorageType) {
                aFilters.push(new sap.ui.model.Filter("StorageType", sap.ui.model.FilterOperator.EQ, sStorageType.toUpperCase()));
            }
            if (sStorageSection) {
                aFilters.push(new sap.ui.model.Filter("StorageSection", sap.ui.model.FilterOperator.EQ, sStorageSection.toUpperCase()));
            }
            if (sStorageBin) {
                aFilters.push(new sap.ui.model.Filter("StorageBin", sap.ui.model.FilterOperator.EQ, sStorageBin.toUpperCase()));
            }
            /*if (sStorageBinType) {
                aFilters.push(new sap.ui.model.Filter("StorageBinType", sap.ui.model.FilterOperator.EQ, sStorageBinType));
            }
                */

            aFilters.push(new sap.ui.model.Filter("Yard", sap.ui.model.FilterOperator.EQ, $.sap.YardNo));
            var oBinModel = new sap.ui.model.json.JSONModel();
            // Read from OData using filters
            oModel.read("/StoargeBinDetailsSet", {
                filters: aFilters,
                success: function (oData) {

                    // Update the displayed list only
                    oBinModel.setProperty("/DisplayedBins", oData.results);

                    /*
                                        oBinModel.setData({
                                            StoargeBinDetailsSet: oData.results
                                        });
                                        */
                    oView.setModel(oBinModel, "bins"); // optional, or set default model
                },
                error: function (oError) {
                    // sap.m.MessageToast.show("Error loading storage bins");
                    console.error(oError);
                }
            });
        },

        onEquipmentChange: function (oEvent) {
            this._bEquipmentChanged = true;
            var sValue = oEvent.getParameter("value");  // Current user input
            var oInput = oEvent.getSource();            // Reference to the Input control

            // Optionally log or debug
            console.log("Equipment input live value:", sValue);

            // Option 1️⃣: You can trigger the value help search dynamically
            // if you want to show suggestions as the user types.
            if (this._oEquipmentHelpDialog) {
                var oBinding = this._oEquipmentHelpDialog.getBinding("items");
                if (oBinding) {
                    var oFilter = new sap.ui.model.Filter("EquipmentNumber", sap.ui.model.FilterOperator.Contains, sValue);
                    oBinding.filter([oFilter]);
                }
            }

        },

        onEquipmentSuggest: function (oEvent) {
            var sTerm = oEvent.getParameter("suggestValue"); // Current user input
            var oInput = oEvent.getSource();

            // Build filter for backend or local model
            var aFilters = [];
            if (sTerm) {
                aFilters.push(new sap.ui.model.Filter("EquipmentNumber", sap.ui.model.FilterOperator.Contains, sTerm));
            }

            // Bind the suggestionItems aggregation dynamically
            oInput.bindAggregation("suggestionItems", {
                path: "/EquipmentSHSet",
                filters: aFilters,
                template: new sap.ui.core.Item({
                    key: "{EquipmentNumber}",
                    text: "{EquipmentNumber} - {EquipmentTypeDescription}"
                })
            });
        },

        onEquipmentSuggestionSelected: function (oEvent) {
            var that = this;
            var oItem = oEvent.getParameter("selectedItem");
            var sKey = oItem.getKey(); // EquipmentNumber

            // Set only the key as the input value
            oEvent.getSource().setValue(sKey);

        },

        onStorTypeValueHelp: function (oEvent) {
            var oView = this.getView();
            // adjust model name if you use a named model
            var oModel = this.getView().getModel();

            // dynamic yard value if needed:
            var sYard = $.sap.YardNo; // or get from some input: this.byId("YardInput").getValue();

            // build OData filter
            var oFilter = new sap.ui.model.Filter("Yard", sap.ui.model.FilterOperator.EQ, sYard);

            // Read from backend with filter
            oModel.read("/StorageTypeSHSet", {
                filters: [oFilter],
                success: function (oData) {
                    // oData.results for V2 OData; for V4 it may be oData.value
                    var aRaw = oData.results || oData.value || oData;

                    // Deduplicate by StorageType (safe-guard)
                    var mSeen = {};
                    var aUnique = [];
                    aRaw.forEach(function (oRow) {
                        // use the field that identifies duplicates; StorageType is assumed
                        var sKey = oRow.StorageType;
                        if (sKey && !mSeen[sKey]) {
                            mSeen[sKey] = true;
                            aUnique.push(oRow);
                        }
                    });

                    // Create JSONModel from unique array
                    var oLocal = new sap.ui.model.json.JSONModel({ items: aUnique });

                    // Create dialog if not created yet
                    if (!this._oStorTypeHelpDialog) {
                        this._oStorTypeHelpDialog = new sap.m.SelectDialog({
                            title: "Select Storage Type",
                            search: this._onStorTypeSearch.bind(this),
                            confirm: this._onStorTypeConfirm.bind(this),
                            cancel: this._onStorTypeCancel.bind(this),
                            items: {
                                path: "/items",
                                template: new sap.m.StandardListItem({
                                    title: "{StorageTypeText}",
                                    type: "Active",
                                    customData: [
                                        new sap.ui.core.CustomData({
                                            key: "StorageType",
                                            value: "{StorageType}" // store key here
                                        })
                                    ]
                                })
                            }
                        });
                    }

                    // bind the local model to the dialog (replace any previous model)
                    this._oStorTypeHelpDialog.setModel(oLocal);
                    // open dialog
                    this._oStorTypeHelpDialog.open();
                }.bind(this),
                error: function (oErr) {
                    console.error("OData read error", oErr);
                    // optionally show a message to user
                }
            });
        },

        onStorSectValueHelp: function (oEvent) {


            var oView = this.getView();
            // adjust model name if you use a named model
            var oModel = this.getView().getModel();


            // dynamic yard value if needed:
            var sYard = $.sap.YardNo; // or get from some input: this.byId("YardInput").getValue();

            // build OData filter
            var oFilter = new sap.ui.model.Filter("Yard", sap.ui.model.FilterOperator.EQ, sYard);

            // Read from backend with filter
            oModel.read("/StorageTypeSHSet", {
                filters: [oFilter],
                success: function (oData) {
                    // oData.results for V2 OData; for V4 it may be oData.value
                    var aRaw = oData.results || oData.value || oData;

                    // Deduplicate by StorageType (safe-guard)
                    var mSeen = {};
                    var aUnique = [];
                    aRaw.forEach(function (oRow) {
                        // use the field that identifies duplicates; StorageType is assumed
                        var sKey = oRow.StorageType;
                        if (sKey && !mSeen[sKey]) {
                            mSeen[sKey] = true;
                            aUnique.push(oRow);
                        }
                    });

                    // Create JSONModel from unique array
                    var oLocal = new sap.ui.model.json.JSONModel({ items: aUnique });

                    // Create dialog if not created yet
                    if (!this._oStorSectHelpDialog) {
                        this._oStorSectHelpDialog = new sap.m.SelectDialog({
                            title: "Select Storage Section",
                            search: this._onStorSectSearch.bind(this),
                            confirm: this._onStorSectConfirm.bind(this),
                            cancel: this._onStorSectCancel.bind(this),
                            items: {
                                path: "/items",
                                template: new sap.m.StandardListItem({
                                    title: "{StorageSectionText}",
                                    type: "Active",
                                    customData: [
                                        new sap.ui.core.CustomData({
                                            key: "StorageSection",
                                            value: "{StorageSectionText}" // store key here
                                        })
                                    ]
                                })
                            }
                        });
                    }

                    // bind the local model to the dialog (replace any previous model)
                    this._oStorSectHelpDialog.setModel(oLocal);
                    // open dialog
                    this._oStorSectHelpDialog.open();
                }.bind(this),
                error: function (oErr) {
                    console.error("OData read error", oErr);
                    // optionally show a message to user
                }
            });


        },


        onEquipmentValueHelp: function (oEvent) {
            var oView = this.getView();
            var oModel = oView.getModel(); // Default model (no name)

            // Create the SelectDialog only once
            if (!this._oEquipmentHelpDialog) {
                this._oEquipmentHelpDialog = new sap.m.SelectDialog({
                    title: "Select Equipment",

                    // 🔍 Search works both on typing and pressing search icon
                    search: this._onEquipmentSearch.bind(this),
                    liveChange: this._onEquipmentSearch.bind(this),

                    confirm: this._onEquipmentConfirm.bind(this),
                    cancel: this._onEquipmentCancel.bind(this),

                    items: {
                        path: "/EquipmentSHSet", // ✅ matches your XML binding
                        template: new sap.m.StandardListItem({
                            title: "{EquipmentNumber}",
                            description: "{EquipmentTypeDescription}"
                        })
                    }
                });

                // ✅ connect the same default model used by your view
                this._oEquipmentHelpDialog.setModel(oModel);
            }

            // Optional: prefilter dialog items using current input value
            var sInputValue = oEvent.getSource().getValue();
            this._oEquipmentHelpDialog.open(sInputValue);
        },
        _onEquipmentSearch: function (oEvent) {
            var sValue = oEvent.getParameter("value");
            this._filterEquipmentItems(sValue, oEvent.getSource());
        },

        _filterEquipmentItems: function (sValue, oDialog) {
            var oBinding = oDialog.getBinding("items");

            if (!oBinding) {
                return;
            }

            var aFilters = [];
            if (sValue) {
                aFilters.push(
                    new sap.ui.model.Filter("EquipmentNumber", sap.ui.model.FilterOperator.Contains, sValue)
                );
            }

            // Explicitly tell OData V2 to update binding context
            oBinding.suspend();               // prevent flicker
            oBinding.filter(aFilters);        // apply the new filter
            oBinding.resume();                // refresh the list
        },



        _onEquipmentConfirm: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("selectedItem");
            if (oSelectedItem) {
                var sEquipment = oSelectedItem.getTitle();
                // Assign value back to your input field
                this.byId("EquipmentInput").setValue(sEquipment);
                this.byId("EquipmentInput").setEditable(false);
                this.byId("auditConfirm").setEnabled(false);
                this._bEditMode(true);
                const oButton = this.byId("editButton");
                oButton.setIcon("sap-icon://edit");
                this.getView().byId("auditChange").setEnabled(true);

            }
        },

        _onEquipmentCancel: function (oEvent) {
            oEvent.getSource().getBinding("items").filter([]);
        },
        _onStorTypeSearch: function (oEvent) {
            var sValue = oEvent.getParameter("value");
            var oFilter = new sap.ui.model.Filter("StorageType", sap.ui.model.FilterOperator.Contains, sValue);
            oEvent.getSource().getBinding("items").filter([oFilter]);
        },

        _onEquipmentCancel: function (oEvent) {
            var sValue = oEvent.getParameter("value");
            var oFilter = new sap.ui.model.Filter("StorageType", sap.ui.model.FilterOperator.Contains, sValue);
            oEvent.getSource().getBinding("items").filter([oFilter]);
        },

        _onStorTypeConfirm: function (oEvent) {
            var oView = this.getView();
            var oSelectedItem = oEvent.getParameter("selectedItem");
            if (oSelectedItem) {
                var sType = oSelectedItem.getCustomData()[0].getValue();
                // Retrieve the text from title if needed
                var sText = oSelectedItem.getTitle();

                // Assign value back to input
                this.byId("StorageType").setValue(sText); // show text
                this.byId("StorageType").data("key", sType); // store key

                var oBinModel = oView.getModel("bins");
                var aAllBins = oBinModel.getProperty("/AllBins") || [];
                var sYardId = oView.byId("YardNumber").getValue();

                // Filter from the unmodified AllBins
                var aFiltered = aAllBins.filter(function (bin) {
                    return bin.Yard === sYardId && bin.StorageType === sType;
                });

                // Update the displayed list only
                oBinModel.setProperty("/DisplayedBins", aFiltered);




            }
        },

        _onStorTypeCancel: function (oEvent) {
            oEvent.getSource().getBinding("items").filter([]);
        },

        _onStorSectSearch: function (oEvent) {
            var sValue = oEvent.getParameter("value");
            var oFilter = new sap.ui.model.Filter("StorageSection", sap.ui.model.FilterOperator.Contains, sValue);
            oEvent.getSource().getBinding("items").filter([oFilter]);
        },

        _onStorSectConfirm: function (oEvent) {
            var oView = this.getView();
            var oSelectedItem = oEvent.getParameter("selectedItem");
            if (oSelectedItem) {
                // Retrieve the key from CustomData
                var sType = oSelectedItem.getCustomData()[0].getValue();
                // Retrieve the text from title if needed
                var sText = oSelectedItem.getTitle();
                // Assign value back to input
                this.byId("StorageSection").setValue(sText); // show text
                this.byId("StorageSection").data("key", sType); // store key


                var oBinModel = oView.getModel("bins");
                var aAllBins = oBinModel.getProperty("/AllBins") || [];
                var sYardId = oView.byId("YardNumber").getValue();

                // Filter from the unmodified AllBins
                var aFiltered = aAllBins.filter(function (bin) {
                    return bin.Yard === sYardId && bin.StorageSection === sType;
                });

                // Update the displayed list only
                oBinModel.setProperty("/DisplayedBins", aFiltered);




            }
        },

        _onStorSectCancel: function (oEvent) {
            oEvent.getSource().getBinding("items").filter([]);
        },

        _bEditMode: function (sFlag) {
            var oModel = this.getView().getModel("mainModel");
            oModel.setProperty("/editEqButton", sFlag);
        },


        onSelectBin: function (oEvent) {
            var oModel = this.getView().getModel();
            this.byId("EquipmentInput").setEditable(false);
            // const oButton = this.byId("editButton");
            // oButton.setIcon("sap-icon://edit");
            this._bEditMode(true);
            this.byId("auditConfirm").setEnabled(true);
            this.byId("auditChange").setEnabled(false);
            var oSelectedItem = oEvent.getParameter("listItem");
            var oBinData = oSelectedItem.getBindingContext("bins").getObject();
            var sSelectedBin = oBinData.StorageBin; // adjust property name if needed

            // 2️⃣ Prepare filter to read from EquipmentSet
            var aFilters = [
                new sap.ui.model.Filter("StorageBin", sap.ui.model.FilterOperator.EQ, sSelectedBin),
                new sap.ui.model.Filter("Yard", sap.ui.model.FilterOperator.EQ, $.sap.YardNo)
            ];

            // 3️⃣ Read the EquipmentSet entity with that filter

            var YardNo = $.sap.YardNo;

            var readurl = "/EquipmentDetailsSet(Yard='" + YardNo + "',StorageBin='" + sSelectedBin + "')";
            var that = this;

            oModel.read(readurl, {
                //filters: aFilters,
                success: function (oData) {
                    if (oData) {
                        // Example: Take the first matching equipment
                        var oEquipment = oData;
                        this.getView().byId("CarrierInput").setValue(oEquipment.CarrierName);
                        this.getView().byId("EquipStorSection").setValue(oEquipment.StorageSectionText);
                        this.getView().byId("parkingSpot").setValue(oEquipment.StorageBin);
                        this.getView().byId("EquipStorType").setValue(oEquipment.StorageTypeText);
                        this.getView().byId("EquipmentInput").setValue(oEquipment.Equipment);
                        this.getView().byId("storBinType").setValue(oEquipment.StorageBinTypeText);
                        this.getView().byId("EquipmentTypeInput").setValue(oEquipment.EquipmentTypeText);
                        this.getView().byId("EquipmentStatusInput").setValue(oEquipment.EquipmentStatus);
                        this.updateYesNoSegmentedButtons(oEquipment);
                        // Optionally set the data in a local JSON model for binding
                        var oEqModel = new sap.ui.model.json.JSONModel(oEquipment);
                        this.getView().setModel(oEqModel, "equipment");
                        this.getView().getModel("mainModel").setProperty("/initialEquipment", oEquipment.Equipment);  //Set Initial Equipment for further use
                    } else {
                        sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("noEquipmFound") + sSelectedBin);
                    }
                }.bind(this),
                error: function (oError) {
                    sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("equipDetailsError") + sSelectedBin);
                    console.error(oError);
                }
            });
        },

        formatStatusState: function (sStatus) {
            const value = String(sStatus).replace(/[^\d]/g, ""); // keep only digits
            switch (value) {
                case "4":
                    return "Success";       // orange
                case "03":
                    return "Success";       // orange
                case "1":
                    return "Success";       // green
                case "0":
                    return "Warning";   // blue
                case "2":
                    return "Warning";   // blue
                case "5":
                    return "Error";   // blue
                default:
                    return "None";          // neutral (gray)
            }
        },

        formatDateTime: function (sDate) {
            if (!sDate || sDate.length !== 14) {
                return "";
            }

            var sYear = sDate.substr(0, 4);
            var sMonth = sDate.substr(4, 2);
            var sDay = sDate.substr(6, 2);
            var sHour = sDate.substr(8, 2);
            var sMinute = sDate.substr(10, 2);
            var sSecond = sDate.substr(12, 2);

            // JS months are 0‑based
            var oDate = new Date(
                Number(sYear),
                Number(sMonth) - 1,
                Number(sDay),
                Number(sHour),
                Number(sMinute),
                Number(sSecond)
            );

            var oFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
                pattern: "dd-MM-yyyy HH:mm:ss" // or any pattern you need
            });

            return oFormat.format(oDate);
        },

        getLeftFlexLayoutData: function () {
            return new sap.m.FlexItemData({
                growFactor: 1,    // takes available space
                shrinkFactor: 1,  // can shrink when needed
                baseSize: "auto"
            });
        },

        getRightFlexLayoutData: function () {
            return new sap.m.FlexItemData({
                growFactor: 0,    // keeps its width
                shrinkFactor: 0,
                minWidth: "6rem"  // ensures visible column
            });
        },

        updateYesNoSegmentedButtons: function (oData) {
            // oData is your backend response object, e.g.:
            // { binBlock: false, EmptyParking: true }

            // 1️⃣ Bin Block
            const oBinSeg = this.byId("_IDGenSegmentedButton1");
            if (oBinSeg) {
                oBinSeg.setSelectedKey(oData.StorageBinBlock ? "Yes" : "No");
            }
            const oBinSwitch = this.byId("idBinBlockSwitch");

            if (oBinSwitch) {
                if (oData.ParkingSpotEmpty === true) {
                    // Set state dynamically from oData
                    oBinSwitch.setState(true);
                }
                else {
                    // Make it read-only / unchangeable
                    oBinSwitch.setState(false);
                }

            }

            const oDgSwitch = this.byId("idDgSwitch");
            if (oDgSwitch) {
                if (oData.DangerousGoods === '1') {
                    // Set state dynamically from oData
                    oDgSwitch.setState(true);
                }
                else {
                    // Make it read-only / unchangeable
                    oDgSwitch.setState(false);
                }
            }

            // 2️⃣ Empty Parking
            /*const oEmptySeg = this.byId("_IDGenSegmentedButton2");
            if (oEmptySeg) {
                oEmptySeg.setSelectedKey(oData.ParkingSpotEmpty ? "Yes" : "No");
            }
                */
        },

        onEditPress: function () {
            // Flip the edit mode flag
            // this._bEditMode = !this._bEditMode;
            this._bEditMode(false);

            // Get controls
            const oInput = this.byId("EquipmentInput");
            const oSubmitBtn = this.byId("auditConfirm");
            const oAuditChangeBtn = this.byId("auditChange");

            // Apply editability
            oInput.setEditable(true);

            // if (sIcon === "sap-icon://save") {
            //     // Edit mode: icon is Save
            //     oAuditChangeBtn.setEnabled(false);
            //     oSubmitBtn.setEnabled(true);
            // } else {
            // View mode: icon is Edit
            oAuditChangeBtn.setEnabled(false);
            oSubmitBtn.setEnabled(false);
            // }
        },

        onSavePress: function () {
            var oModel = this.getView().getModel();
            var that = this;
            // Get controls
            const oInput = this.byId("EquipmentInput");
            const oSubmitBtn = this.byId("auditConfirm");
            const oAuditChangeBtn = this.byId("auditChange");
            var iEquipment = this.getView().getModel("mainModel").getProperty("/initialEquipment");
            var sValue = oInput.getValue();
            if (!sValue) {
                return;
            } else {
                var ofunctionParams = {
                    Equipment: sValue,
                    Yard: $.sap.YardNo
                };
                oModel.callFunction("/EQUIPMENT_CHECK", {
                    method: "POST",
                    urlParameters: ofunctionParams,
                    success: function (oData, oResponse) {
                        // sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("auditConfirmSuccess"));
                        if (oData.EQUIPMENT_CHECK.EquipmentExist) {
                            if (sValue === iEquipment) {
                                // Apply editability
                                oInput.setEditable(false);
                                oAuditChangeBtn.setEnabled(false);
                                oSubmitBtn.setEnabled(true);
                            }
                        } else {
                            that.getView().getModel("mainModel").setProperty("/newEquipmentValue", sValue)
                            that._openCreateEquipmentDialogById();
                            // Apply editability
                            oInput.setEditable(false);
                            oAuditChangeBtn.setEnabled(false);
                            oSubmitBtn.setEnabled(false);
                        }
                        // Flip the edit mode flag
                        this._bEditMode(true);
                    },
                    error: function (oError) {
                        // sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("auditConfirmError"));
                    },
                });
            }
        },



        onEquipmentSelect: function (oEvent) {
            var oSelectedItem = oEvent.getParameter("selectedItem");

            if (oSelectedItem) {
                var sKey = oSelectedItem.getKey();
                var sText = oSelectedItem.getText();

                // Optional: store key somewhere for backend
                this.getView().byId("EquipmentInput").data("key", sKey);

                // Optional: update other fields or trigger logic
                console.log("Selected Equipment:", sKey, sText);
            }
        },


        onAuditConfirm: function () {
            var that = this;
            var oModel = this.getView().getModel();
            const oBinSeg = this.byId("_IDGenSegmentedButton1");
            if (oBinSeg.getSelectedKey() === "Yes") {
                //this.handleMessage(that.getView().getModel("i18n").getResourceBundle().getText("binBlockedAuditConfirm"), "error");
                sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("binBlockedAuditConfirm"));
                return;
            }

            var equipment = this.getView().byId("EquipmentInput").getValue();
            if (!equipment) {
                // this.handleMessage(that.getView().getModel("i18n").getResourceBundle().getText("equipmentNotFound"), "warning");
                sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("equipmentNotFound"));
                return;
            }

            var equipmentType = this.getView().byId("EquipmentTypeInput").getValue();
            var storageSection = this.getView().byId("EquipStorSection").getValue();
            var storageBin = this.getView().byId("parkingSpot").getValue();
            var storageType = this.getView().byId("EquipStorType").getValue();


            var ofunctionParams = {
                Equipment: equipment,
                EquipmentType: equipmentType,
                StorageBin: storageBin,
                StorageSection: storageSection,
                StorageType: storageType,
                Yard: $.sap.YardNo

            };
            var that = this;
            oModel.callFunction("/AUDIT_CONFIRM", {
                method: "POST",
                urlParameters: ofunctionParams,
                success: function (oData, oResponse) {
                    sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("auditConfirmSuccess"));
                    that.byId("auditConfirm").setEnabled(false);
                    that._proceedToNextRecord();
                },
                error: function (oError) {
                    sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("auditConfirmError"));
                },

            });

        },


        onAuditChange: function () {
            var oModel = this.getView().getModel();
            var equipment = this.getView().byId("EquipmentInput").getValue();
            var equipmentType = this.getView().byId("EquipmentTypeInput").getValue();
            var storageSection = this.getView().byId("EquipStorSection").getValue();
            var storageBin = this.getView().byId("parkingSpot").getValue();
            var storageType = this.getView().byId("EquipStorType").getValue();
            var that = this;

            var ofunctionParams = {
                Equipment: equipment,
                EquipmentType: equipmentType,
                StorageBin: storageBin,
                StorageSection: storageSection,
                StorageType: storageType,
                Yard: $.sap.YardNo

            };

            oModel.callFunction("/AUDIT_CHANGE", {
                method: "POST",
                urlParameters: ofunctionParams,
                success: function (oData, oResponse) {
                    sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("auditChangeSuccess"));
                    that.byId("auditChange").setEnabled(false);


                },
                error: function (oError) {
                    sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("auditChangeError"));

                },

            });

        },

        onSegButtonChange: function (oEvent) {
            var oModel = this.getView().getModel();
            var sKey = oEvent.getParameter("item").getKey();
            var storageBin = this.getView().byId("parkingSpot").getValue();
            var that = this;
            var ofunctionParams = {
                StorageBin: storageBin,
                Yard: $.sap.YardNo

            };
            var that = this;
            if (sKey === "Yes") {

                oModel.callFunction("/BLOCK_BIN", {
                    method: "POST",
                    urlParameters: ofunctionParams,
                    success: function (oData, oResponse) {
                        sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("bin") + " " + storageBin + " " + " " + that.getView().getModel("i18n").getResourceBundle().getText("binBlockSuccess"));
                        that.getView().byId("auditConfirm").setEnabled(false);

                    },
                    error: function (oError) {
                        sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("bin") + " " + storageBin + " " + " " + that.getView().getModel("i18n").getResourceBundle().getText("binBlockError"));



                    },

                });
            } else {
                oModel.callFunction("/UNBLOCK_BIN", {
                    method: "POST",
                    urlParameters: ofunctionParams,
                    success: function (oData, oResponse) {
                        sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("bin") + " " + storageBin + " " + " " + that.getView().getModel("i18n").getResourceBundle().getText("binUnblockSuccess"));
                        that.getView().byId("auditConfirm").setEnabled(true);

                    },
                    error: function (oError) {
                        sap.m.MessageToast.show(that.getView().getModel("i18n").getResourceBundle().getText("bin") + " " + storageBin + " " + " " + that.getView().getModel("i18n").getResourceBundle().getText("binUnblockError"));

                    },

                });
            }
        },

        onBinEnter: function (oEvent) {
            var sValue = oEvent.getParameter("value");
            sValue = sValue.toUpperCase();
            var oView = this.getView();

            var oBinModel = oView.getModel("bins");
            var aAllBins = oBinModel.getProperty("/AllBins") || [];
            var sYardId = oView.byId("YardNumber").getValue();

            // Filter from the unmodified AllBins
            var aFiltered = aAllBins.filter(function (bin) {
                return bin.Yard === sYardId && bin.StorageBin === sValue;
            });

            // Update the displayed list only
            oBinModel.setProperty("/DisplayedBins", aFiltered);



        },



        handleMessage: function (sMessage, sMessageBoxType) {
            MessageBox[sMessageBoxType](sMessage, {
                actions: [MessageBox.Action.OK],
                onClose: function (oAction) {
                    if (oAction === MessageBox.Action.OK) {
                    }
                }.bind(this)
            });

        },

        _openCreateEquipmentDialogById: function (oEvent) {
            if (!this._oCreateEquipmentDialog) {
                Fragment.load({
                    name: "demoaudit.zylaudit.fragments.CreateEquipment",
                    controller: this
                }).then((oDestPopup) => {
                    this.getView().addDependent(oDestPopup);
                    this._oCreateEquipmentDialog = oDestPopup;
                    this._oCreateEquipmentDialog.open();
                });
            } else {
                this._oCreateEquipmentDialog.open();
            }
        },

        _proceedToNextRecord: function () {
            var oList = this.byId("binList");              // master list
            var oItem = oList.getSelectedItem();          // current item
            var aItems = oList.getItems();
            if (!oItem || !aItems.length) {
                return;
            }
            var iIndex = aItems.indexOf(oItem);
            var iNext = iIndex + 1;
            // Optional: handle end of list
            if (iNext >= aItems.length) {
                // no more items -> clear detail or show message
                return;
            }
            var oNextItem = aItems[iNext];
            // Select next item and fire selectionChange so detail read is triggered
            oList.setSelectedItem(oNextItem, true);   // third param = fire event
            // Manually call your detail loading logic
                this.onSelectBin({
                    getParameter: function () {
                        return oNextItem;
                    }
                });
        },


        onCreateEquipmentDialogSubmitPress: function () {
            this._oCreateEquipmentDialog.close();
        },

        onCreateEquipmentDialogCancelPress: function () {
            this._oCreateEquipmentDialog.close();
        }

    });
});