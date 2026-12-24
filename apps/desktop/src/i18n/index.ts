import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import enCommon from "./en-IN/common.json";
import enReception from "./en-IN/reception.json";
import enDoctor from "./en-IN/doctor.json";
import enLaboratory from "./en-IN/laboratory.json";
import enReports from "./en-IN/reports.json";
import enOperations from "./en-IN/operations.json";

import guCommon from "./gu-IN/common.json";
import guReception from "./gu-IN/reception.json";
import guDoctor from "./gu-IN/doctor.json";
import guLaboratory from "./gu-IN/laboratory.json";
import guReports from "./gu-IN/reports.json";
import guOperations from "./gu-IN/operations.json";

import hiCommon from "./hi-IN/common.json";
import hiReception from "./hi-IN/reception.json";
import hiDoctor from "./hi-IN/doctor.json";
import hiLaboratory from "./hi-IN/laboratory.json";
import hiReports from "./hi-IN/reports.json";
import hiOperations from "./hi-IN/operations.json";

void i18n.use(initReactI18next).init({
  lng: "en-IN",
  fallbackLng: false, // No silent fallback — a missing key must be fixed
  ns: ["common", "reception", "doctor", "laboratory", "reports", "operations"],
  defaultNS: "common",
  resources: {
    "en-IN": {
      common: enCommon,
      reception: enReception,
      doctor: enDoctor,
      laboratory: enLaboratory,
      reports: enReports,
      operations: enOperations,
    },
    "gu-IN": {
      common: guCommon,
      reception: guReception,
      doctor: guDoctor,
      laboratory: guLaboratory,
      reports: guReports,
      operations: guOperations,
    },
    "hi-IN": {
      common: hiCommon,
      reception: hiReception,
      doctor: hiDoctor,
      laboratory: hiLaboratory,
      reports: hiReports,
      operations: hiOperations,
    },
  },
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
