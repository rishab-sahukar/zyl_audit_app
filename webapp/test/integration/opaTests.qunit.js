/* global QUnit */
QUnit.config.autostart = false;

sap.ui.require(["demoaudit/zylaudit/test/integration/AllJourneys"
], function () {
	QUnit.start();
});
