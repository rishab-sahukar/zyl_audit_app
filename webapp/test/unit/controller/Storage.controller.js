/*global QUnit*/

sap.ui.define([
	"demoaudit/zylaudit/controller/Storage.controller"
], function (Controller) {
	"use strict";

	QUnit.module("Storage Controller");

	QUnit.test("I should test the Storage controller", function (assert) {
		var oAppController = new Controller();
		oAppController.onInit();
		assert.ok(oAppController);
	});

});
