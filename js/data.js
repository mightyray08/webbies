/* ==========================================================================
   PetroKeep CMMS — Data Layer, Petroleum Reference Constants & Seed Data
   Persists locally in browser localStorage with JSON backup/restore support.
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'petrokeep_cmms_v1';

  const FACILITIES = [
    'Port Harcourt Refinery',
    'Bonga Offshore Platform',
    'Escravos Tank Farm',
    'Warri Gas Compression Station'
  ];

  const CATEGORIES = [
    'Centrifugal Pump',
    'Gas Compressor',
    'Pressure Valve / PSV',
    'Heat Exchanger',
    '3-Phase Separator',
    'Storage Tank',
    'Gas Turbine / Generator',
    'Pipeline & Manifold',
    'Flare & Safety System',
    'Flow Metering Skid',
    'Electrical Switchgear'
  ];

  const ZONE_CLASSES = [
    'Zone 0 — Continuous Hazard',
    'Zone 1 — Hazardous',
    'Zone 2 — Intermittent Hazard',
    'Safe Area'
  ];

  const ASSET_STATUSES = [
    'Operational',
    'Under Maintenance',
    'Fault / Restricted',
    'Standby',
    'Decommissioned'
  ];

  const CRITICALITY_LEVELS = [
    { code: 'A', label: 'A — Safety / Production Critical' },
    { code: 'B', label: 'B — Essential Process Asset' },
    { code: 'C', label: 'C — General / Auxiliary' }
  ];

  const FAULT_CATEGORIES = [
    'Seal / Hydrocarbon Leak',
    'Vibration / Bearing Wear',
    'Pressure / Flow Drift',
    'Corrosion / Erosion',
    'Thermal / Overheating',
    'Instrumentation / Sensor',
    'Electrical / Trip',
    'Valve Passing / Jammed',
    'Blockage / Fouling'
  ];

  const FAULT_SEVERITIES = ['Critical', 'High', 'Medium', 'Low'];
  const FAULT_STATUSES = ['Open', 'Investigating', 'Under Repair', 'Resolved'];

  const MAINTENANCE_TYPES = [
    'Preventive (PM)',
    'Corrective (CM)',
    'Predictive (NDT/Vibration)',
    'Statutory Inspection',
    'Calibration',
    'Turnaround / Overhaul'
  ];

  function toISODate(date) {
    const d = new Date(date.getTime());
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function daysFromToday(offsetDays) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + offsetDays);
    return toISODate(d);
  }

  function monthsAgoDate(monthsAgo, dayOfMonth) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(1);
    d.setMonth(d.getMonth() - monthsAgo);
    const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(dayOfMonth || 15, maxDay));
    return toISODate(d);
  }

  function addDaysToISO(isoDate, days) {
    if (!isoDate) return daysFromToday(days);
    const parts = isoDate.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    d.setDate(d.getDate() + Number(days || 0));
    return toISODate(d);
  }

  function daysUntil(isoDate) {
    if (!isoDate) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    const parts = isoDate.split('-').map(Number);
    const target = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
    return Math.round((target - today) / 86400000);
  }

  function createSeedData() {
    const equipment = [
      {
        id: 'EQ-1001',
        tag: 'PMP-104B',
        name: 'Crude Charge Centrifugal Pump B',
        category: 'Centrifugal Pump',
        facility: 'Port Harcourt Refinery',
        area: 'CDU Unit 1',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Flowserve',
        model: 'DMX 125-315',
        serialNumber: 'FLS-98234-B',
        installDate: '2019-04-12',
        rating: '42 bar / 185°C',
        criticality: 'A',
        pmIntervalDays: 90,
        lastMaintenanceDate: daysFromToday(-112),
        nextMaintenanceDate: daysFromToday(-22),
        status: 'Fault / Restricted',
        custodian: 'Eng. Chidi Okafor',
        notes: 'API 610 heavy-duty process pump. Dual mechanical seal flush requires API Plan 53B check.'
      },
      {
        id: 'EQ-1002',
        tag: 'CMP-201A',
        name: 'Flash Gas Centrifugal Compressor A',
        category: 'Gas Compressor',
        facility: 'Warri Gas Compression Station',
        area: 'Compression Train A',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Baker Hughes',
        model: 'BCL 406/N',
        serialNumber: 'BH-44102-A',
        installDate: '2020-08-19',
        rating: '95 bar / 140°C',
        criticality: 'A',
        pmIntervalDays: 60,
        lastMaintenanceDate: daysFromToday(-69),
        nextMaintenanceDate: daysFromToday(-9),
        status: 'Operational',
        custodian: 'Eng. Aminu Bello',
        notes: 'Dry gas seal differential pressure monitored continuously via DCS.'
      },
      {
        id: 'EQ-1003',
        tag: 'PSV-109',
        name: 'Hydrotreater Thermal Relief Valve',
        category: 'Pressure Valve / PSV',
        facility: 'Port Harcourt Refinery',
        area: 'DHT Unit 2',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Emerson Crosby',
        model: 'JOS-E 4M6',
        serialNumber: 'CRS-77319',
        installDate: '2018-11-03',
        rating: '68 bar set / 310°C',
        criticality: 'A',
        pmIntervalDays: 180,
        lastMaintenanceDate: daysFromToday(-195),
        nextMaintenanceDate: daysFromToday(-15),
        status: 'Operational',
        custodian: 'Eng. Ngozi Adeyemi',
        notes: 'Statutory API 526 pop-test and calibration required prior to next turnaround.'
      },
      {
        id: 'EQ-1004',
        tag: 'SEP-301',
        name: 'HP Production 3-Phase Separator',
        category: '3-Phase Separator',
        facility: 'Bonga Offshore Platform',
        area: 'Topside Module M2',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Cameron',
        model: 'HPS-3800',
        serialNumber: 'CAM-20411',
        installDate: '2017-06-22',
        rating: '110 bar / 92°C',
        criticality: 'A',
        pmIntervalDays: 180,
        lastMaintenanceDate: daysFromToday(-150),
        nextMaintenanceDate: daysFromToday(30),
        status: 'Operational',
        custodian: 'Eng. Tunde Balogun',
        notes: 'H2S service vessel. Internal ultrasonic thickness testing scheduled.'
      },
      {
        id: 'EQ-1005',
        tag: 'HEX-215',
        name: 'Overhead Condenser Shell & Tube',
        category: 'Heat Exchanger',
        facility: 'Port Harcourt Refinery',
        area: 'CDU Unit 1',
        zoneClass: 'Zone 2 — Intermittent Hazard',
        manufacturer: 'Alfa Laval',
        model: 'TEM-BEM 1400',
        serialNumber: 'ALV-55390',
        installDate: '2016-02-14',
        rating: '24 bar / 225°C',
        criticality: 'B',
        pmIntervalDays: 120,
        lastMaintenanceDate: daysFromToday(-115),
        nextMaintenanceDate: daysFromToday(5),
        status: 'Operational',
        custodian: 'Eng. Chidi Okafor',
        notes: 'Monitor fouling delta-P; chemical cleaning performed during annual shutdown.'
      },
      {
        id: 'EQ-1006',
        tag: 'TNK-012',
        name: 'Crude Export Floating Roof Tank 12',
        category: 'Storage Tank',
        facility: 'Escravos Tank Farm',
        area: 'South Tank Bay',
        zoneClass: 'Zone 0 — Continuous Hazard',
        manufacturer: 'CB&I',
        model: 'API-650 500k bbl',
        serialNumber: 'CBI-12088',
        installDate: '2015-09-30',
        rating: 'Atmospheric / 60°C',
        criticality: 'A',
        pmIntervalDays: 180,
        lastMaintenanceDate: daysFromToday(-176),
        nextMaintenanceDate: daysFromToday(4),
        status: 'Operational',
        custodian: 'Eng. Ibrahim Musa',
        notes: 'Rim seal integrity and roof drain valve checks per API 653.'
      },
      {
        id: 'EQ-1007',
        tag: 'TRB-501',
        name: 'Gas Turbine Generator Unit 1',
        category: 'Gas Turbine / Generator',
        facility: 'Bonga Offshore Platform',
        area: 'Power Module M4',
        zoneClass: 'Zone 2 — Intermittent Hazard',
        manufacturer: 'Siemens Energy',
        model: 'SGT-400 (13 MW)',
        serialNumber: 'SIE-60821',
        installDate: '2021-01-11',
        rating: '13.4 MW / 11 kV',
        criticality: 'A',
        pmIntervalDays: 90,
        lastMaintenanceDate: daysFromToday(-42),
        nextMaintenanceDate: daysFromToday(48),
        status: 'Operational',
        custodian: 'Eng. Tunde Balogun',
        notes: 'Borescope hot-section inspection every 8,000 running hours.'
      },
      {
        id: 'EQ-1008',
        tag: 'VLV-418',
        name: 'Subsea Riser ESD Isolation Valve',
        category: 'Pressure Valve / PSV',
        facility: 'Bonga Offshore Platform',
        area: 'Riser Deck',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Schlumberger',
        model: 'ESD-BV 16in 1500#',
        serialNumber: 'SLB-33018',
        installDate: '2018-03-08',
        rating: '250 bar / 110°C',
        criticality: 'A',
        pmIntervalDays: 90,
        lastMaintenanceDate: daysFromToday(-94),
        nextMaintenanceDate: daysFromToday(-4),
        status: 'Under Maintenance',
        custodian: 'Eng. Folake Ogunleye',
        notes: 'Partial stroke test (PST) failed tolerance on previous run; actuator overhaul active.'
      },
      {
        id: 'EQ-1009',
        tag: 'PIP-702',
        name: 'Export Trunkline Manifold Segment 7',
        category: 'Pipeline & Manifold',
        facility: 'Escravos Tank Farm',
        area: 'Metering & Export Corridor',
        zoneClass: 'Zone 2 — Intermittent Hazard',
        manufacturer: 'Tenaris',
        model: 'API 5L X65 24in',
        serialNumber: 'TEN-70214',
        installDate: '2014-07-01',
        rating: '80 bar / 70°C',
        criticality: 'A',
        pmIntervalDays: 180,
        lastMaintenanceDate: daysFromToday(-70),
        nextMaintenanceDate: daysFromToday(110),
        status: 'Operational',
        custodian: 'Eng. Ibrahim Musa',
        notes: 'Cathodic protection rectifiers audited monthly; smart pigging scheduled Q4.'
      },
      {
        id: 'EQ-1010',
        tag: 'PMP-118A',
        name: 'Firewater Jockey & Booster Pump A',
        category: 'Flare & Safety System',
        facility: 'Escravos Tank Farm',
        area: 'Fire Station North',
        zoneClass: 'Safe Area',
        manufacturer: 'Sulzer',
        model: 'MSD 100-250',
        serialNumber: 'SLZ-19044',
        installDate: '2021-05-17',
        rating: '16 bar / Ambient',
        criticality: 'A',
        pmIntervalDays: 30,
        lastMaintenanceDate: daysFromToday(-28),
        nextMaintenanceDate: daysFromToday(2),
        status: 'Operational',
        custodian: 'Eng. Samuel Etim',
        notes: 'Weekly auto-start test passed; monthly NFPA 25 flow curve verification upcoming.'
      },
      {
        id: 'EQ-1011',
        tag: 'MET-310',
        name: 'Custody Transfer Coriolis Metering Skid',
        category: 'Flow Metering Skid',
        facility: 'Escravos Tank Farm',
        area: 'Export Jetty Bay',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Emerson Micro Motion',
        model: 'CMF400M Dual Run',
        serialNumber: 'EMR-31092',
        installDate: '2022-03-14',
        rating: '40 bar / 85°C',
        criticality: 'B',
        pmIntervalDays: 90,
        lastMaintenanceDate: daysFromToday(-35),
        nextMaintenanceDate: daysFromToday(55),
        status: 'Operational',
        custodian: 'Eng. Samuel Etim',
        notes: 'Meter proving required for regulatory export compliance.'
      },
      {
        id: 'EQ-1012',
        tag: 'CMP-204B',
        name: 'Gas Lift Reciprocating Compressor B',
        category: 'Gas Compressor',
        facility: 'Warri Gas Compression Station',
        area: 'Compression Train B',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Ariel',
        model: 'JGK/4',
        serialNumber: 'ARL-51042',
        installDate: '2019-10-09',
        rating: '125 bar / 150°C',
        criticality: 'B',
        pmIntervalDays: 90,
        lastMaintenanceDate: daysFromToday(-81),
        nextMaintenanceDate: daysFromToday(9),
        status: 'Operational',
        custodian: 'Eng. Aminu Bello',
        notes: 'Suction valve plate wear observed slightly elevated on cylinder 3.'
      },
      {
        id: 'EQ-1013',
        tag: 'FLR-801',
        name: 'Elevated Flare Stack Pilot & Ignition',
        category: 'Flare & Safety System',
        facility: 'Warri Gas Compression Station',
        area: 'North Flare Pit',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'John Zink',
        model: 'EEM-Pilot 3X',
        serialNumber: 'JZK-88201',
        installDate: '2018-06-05',
        rating: '2.5 bar / 950°C tip',
        criticality: 'A',
        pmIntervalDays: 60,
        lastMaintenanceDate: daysFromToday(-21),
        nextMaintenanceDate: daysFromToday(39),
        status: 'Operational',
        custodian: 'Eng. Ngozi Adeyemi',
        notes: 'Thermocouple redundancy verified across all three pilot burners.'
      },
      {
        id: 'EQ-1014',
        tag: 'SWG-902',
        name: '11kV Primary Distribution Switchgear',
        category: 'Electrical Switchgear',
        facility: 'Port Harcourt Refinery',
        area: 'Main Substation SS-2',
        zoneClass: 'Safe Area',
        manufacturer: 'ABB',
        model: 'UniGear ZS1',
        serialNumber: 'ABB-90218',
        installDate: '2020-02-28',
        rating: '11 kV / 2500 A',
        criticality: 'B',
        pmIntervalDays: 180,
        lastMaintenanceDate: daysFromToday(-162),
        nextMaintenanceDate: daysFromToday(18),
        status: 'Operational',
        custodian: 'Eng. Folake Ogunleye',
        notes: 'Infrared thermography scan due next maintenance window.'
      },
      {
        id: 'EQ-1015',
        tag: 'PMP-209C',
        name: 'Produced Water Reinjection Pump C',
        category: 'Centrifugal Pump',
        facility: 'Bonga Offshore Platform',
        area: 'Water Treatment Skid',
        zoneClass: 'Zone 2 — Intermittent Hazard',
        manufacturer: 'Sulzer',
        model: 'GSG 80-200',
        serialNumber: 'SLZ-44290',
        installDate: '2021-11-12',
        rating: '140 bar / 65°C',
        criticality: 'C',
        pmIntervalDays: 90,
        lastMaintenanceDate: daysFromToday(-48),
        nextMaintenanceDate: daysFromToday(42),
        status: 'Standby',
        custodian: 'Eng. Tunde Balogun',
        notes: 'Auto-standby unit rotated every 14 days to prevent shaft bowing.'
      },
      {
        id: 'EQ-1016',
        tag: 'VLV-425',
        name: 'LP Flare Knock-Out Drain Valve',
        category: 'Pressure Valve / PSV',
        facility: 'Warri Gas Compression Station',
        area: 'Knock-Out Drum Area',
        zoneClass: 'Zone 1 — Hazardous',
        manufacturer: 'Kitamura',
        model: 'KTV-8in 300#',
        serialNumber: 'KTM-10425',
        installDate: '2017-04-20',
        rating: '50 bar / 120°C',
        criticality: 'C',
        pmIntervalDays: 120,
        lastMaintenanceDate: daysFromToday(-55),
        nextMaintenanceDate: daysFromToday(65),
        status: 'Operational',
        custodian: 'Eng. Aminu Bello',
        notes: 'Stem packing replaced last year; minimal weeping observed.'
      }
    ];

    const faults = [
      {
        id: 'FLT-2041',
        equipmentId: 'EQ-1001',
        reportedDate: daysFromToday(-2),
        severity: 'Critical',
        category: 'Seal / Hydrocarbon Leak',
        status: 'Open',
        safetyImpact: true,
        reportedBy: 'Shift Operator D. Okon',
        description: 'Weeping observed on outboard mechanical seal gland; gas detector registered 8% LEL near pump skid base. Area barricaded and unit switched to Pump A.',
        correctiveAction: 'Isolate & depressurize under PTW. Replace API Plan 53B cartridge seal.',
        resolvedDate: ''
      },
      {
        id: 'FLT-2040',
        equipmentId: 'EQ-1008',
        reportedDate: daysFromToday(-5),
        severity: 'Critical',
        category: 'Valve Passing / Jammed',
        status: 'Under Repair',
        safetyImpact: true,
        reportedBy: 'Control Room Supervisor',
        description: 'Partial stroke test (PST) timed out at 62% travel instead of required 85% within 15s window.',
        correctiveAction: 'Hydraulic actuator spring pack and solenoid spool valve currently under overhaul.',
        resolvedDate: ''
      },
      {
        id: 'FLT-2039',
        equipmentId: 'EQ-1002',
        reportedDate: daysFromToday(-4),
        severity: 'High',
        category: 'Vibration / Bearing Wear',
        status: 'Investigating',
        safetyImpact: false,
        reportedBy: 'DCS Reliability Alert',
        description: 'Drive-end radial vibration rose from 2.4 mm/s to 5.8 mm/s RMS during peak gas throughput.',
        correctiveAction: 'FFT spectrum analysis scheduled with condition monitoring team.',
        resolvedDate: ''
      },
      {
        id: 'FLT-2038',
        equipmentId: 'EQ-1005',
        reportedDate: daysFromToday(-9),
        severity: 'Medium',
        category: 'Blockage / Fouling',
        status: 'Open',
        safetyImpact: false,
        reportedBy: 'Process Eng. K. Nwosu',
        description: 'Tube-side differential pressure increased by 0.65 bar over baseline, reducing overhead cooling efficiency.',
        correctiveAction: 'Schedule chemical backflush during upcoming 5-day PM window.',
        resolvedDate: ''
      },
      {
        id: 'FLT-2037',
        equipmentId: 'EQ-1012',
        reportedDate: daysFromToday(-11),
        severity: 'Medium',
        category: 'Thermal / Overheating',
        status: 'Investigating',
        safetyImpact: false,
        reportedBy: 'Shift Tech M. Yusuf',
        description: 'Stage 2 discharge valve temperature 14°C above sister cylinders during full load.',
        correctiveAction: 'Inspect suction/discharge reed plates for carbon fouling at next PM.',
        resolvedDate: ''
      },
      {
        id: 'FLT-2036',
        equipmentId: 'EQ-1006',
        reportedDate: daysFromToday(-16),
        severity: 'High',
        category: 'Corrosion / Erosion',
        status: 'Open',
        safetyImpact: true,
        reportedBy: 'NDT Inspector A. Lawal',
        description: 'Localized pitting detected under insulation on wind girder bracket quadrant B (depth ~2.4 mm).',
        correctiveAction: 'Abrasive blasting, weld build-up assessment, and epoxy recoat required.',
        resolvedDate: ''
      },
      {
        id: 'FLT-2035',
        equipmentId: 'EQ-1014',
        reportedDate: daysFromToday(-24),
        severity: 'Low',
        category: 'Instrumentation / Sensor',
        status: 'Resolved',
        safetyImpact: false,
        reportedBy: 'Elec. Tech P. Eze',
        description: 'Intermittent panel meter flickering on Feeder Bay 4 kW readout.',
        correctiveAction: 'Tightened loose CT terminal block and verified calibration.',
        resolvedDate: daysFromToday(-22)
      },
      {
        id: 'FLT-2034',
        equipmentId: 'EQ-1007',
        reportedDate: daysFromToday(-45),
        severity: 'High',
        category: 'Thermal / Overheating',
        status: 'Resolved',
        safetyImpact: false,
        reportedBy: 'Turbine Specialist R. Obi',
        description: 'Exhaust gas temperature spread reached 28°C across thermocouple array during startup.',
        correctiveAction: 'Replaced #4 fuel nozzle assembly and re-calibrated combustor spread.',
        resolvedDate: daysFromToday(-42)
      },
      {
        id: 'FLT-2033',
        equipmentId: 'EQ-1009',
        reportedDate: daysFromToday(-73),
        severity: 'Medium',
        category: 'Corrosion / Erosion',
        status: 'Resolved',
        safetyImpact: false,
        reportedBy: 'CP Field Team',
        description: 'Pipe-to-soil cathodic protection potential dipped to -790 mV CSE at test post TP-14.',
        correctiveAction: 'Replaced sacrificial anode lead and re-balanced transformer rectifier tap.',
        resolvedDate: daysFromToday(-70)
      },
      {
        id: 'FLT-2032',
        equipmentId: 'EQ-1013',
        reportedDate: daysFromToday(-23),
        severity: 'High',
        category: 'Electrical / Trip',
        status: 'Resolved',
        safetyImpact: true,
        reportedBy: 'HSE Watch Officer',
        description: 'Pilot Burner #2 igniter transformer failed continuous spark test during rainstorm.',
        correctiveAction: 'Replaced IP66 ignition coil pack and resealed junction conduit.',
        resolvedDate: daysFromToday(-21)
      }
    ];

    const history = [
      {
        id: 'MNT-5018',
        equipmentId: 'EQ-1013',
        date: monthsAgoDate(0, 2) <= daysFromToday(0) ? daysFromToday(-21) : daysFromToday(-18),
        type: 'Corrective (CM)',
        workOrder: 'WO-2026-1192',
        ptwNumber: 'PTW-2026-0891',
        technician: 'Eng. Ngozi Adeyemi',
        downtimeHours: 3.5,
        cost: 4200,
        partsUsed: 'Ignition coil pack, silicone HV cable, IP66 gland',
        summary: 'Replaced failed pilot burner #2 igniter transformer; verified auto-reignition across all 3 pilots.',
        verified: true
      },
      {
        id: 'MNT-5017',
        equipmentId: 'EQ-1010',
        date: daysFromToday(-28),
        type: 'Statutory Inspection',
        workOrder: 'WO-2026-1180',
        ptwNumber: 'PTW-2026-0865',
        technician: 'Eng. Samuel Etim',
        downtimeHours: 1.0,
        cost: 1850,
        partsUsed: 'Gasket kit, lube oil 5L',
        summary: 'Completed NFPA 25 flow performance verification and diesel backup crank test.',
        verified: true
      },
      {
        id: 'MNT-5016',
        equipmentId: 'EQ-1011',
        date: daysFromToday(-35),
        type: 'Calibration',
        workOrder: 'WO-2026-1164',
        ptwNumber: 'PTW-2026-0840',
        technician: 'Metrology Contractor (SGS)',
        downtimeHours: 4.0,
        cost: 7600,
        partsUsed: 'Master prover seals',
        summary: 'Dual-run Coriolis custody transfer meter proving passed within ±0.08% accuracy.',
        verified: true
      },
      {
        id: 'MNT-5015',
        equipmentId: 'EQ-1007',
        date: daysFromToday(-42),
        type: 'Corrective (CM)',
        workOrder: 'WO-2026-1149',
        ptwNumber: 'PTW-2026-0812',
        technician: 'Eng. Tunde Balogun',
        downtimeHours: 14.5,
        cost: 28400,
        partsUsed: 'Fuel nozzle assembly #4, combustor gaskets',
        summary: 'Resolved EGT spread alarm; replaced nozzle #4 and performed full load heat-run.',
        verified: true
      },
      {
        id: 'MNT-5014',
        equipmentId: 'EQ-1015',
        date: daysFromToday(-48),
        type: 'Preventive (PM)',
        workOrder: 'WO-2026-1122',
        ptwNumber: 'PTW-2026-0798',
        technician: 'Eng. Tunde Balogun',
        downtimeHours: 2.0,
        cost: 2150,
        partsUsed: 'ISO VG 46 bearing oil, coupling elastomer',
        summary: '90-day lubrication, laser alignment check (0.02 mm), and standby rotation test.',
        verified: true
      },
      {
        id: 'MNT-5013',
        equipmentId: 'EQ-1016',
        date: daysFromToday(-55),
        type: 'Preventive (PM)',
        workOrder: 'WO-2026-1105',
        ptwNumber: 'PTW-2026-0774',
        technician: 'Eng. Aminu Bello',
        downtimeHours: 1.5,
        cost: 980,
        partsUsed: 'Graphite stem packing rings',
        summary: 'Valve stroking test, actuator air regulator drain, and gland follower re-torque.',
        verified: true
      },
      {
        id: 'MNT-5012',
        equipmentId: 'EQ-1009',
        date: daysFromToday(-70),
        type: 'Predictive (NDT/Vibration)',
        workOrder: 'WO-2026-1081',
        ptwNumber: 'PTW-2026-0750',
        technician: 'Eng. Ibrahim Musa',
        downtimeHours: 0,
        cost: 5400,
        partsUsed: 'Anode junction shunt, copper lug',
        summary: 'Cathodic protection restored to -1020 mV CSE. Ultrasonic weld check showed zero wall loss.',
        verified: true
      },
      {
        id: 'MNT-5011',
        equipmentId: 'EQ-1012',
        date: daysFromToday(-81),
        type: 'Preventive (PM)',
        workOrder: 'WO-2026-1054',
        ptwNumber: 'PTW-2026-0723',
        technician: 'Eng. Aminu Bello',
        downtimeHours: 8.0,
        cost: 9850,
        partsUsed: 'Oil filter cartridge, interstage wiper rings',
        summary: 'Compressor 2,000-hour PM: oil analysis clean, crosshead clearance within Ariel spec.',
        verified: true
      },
      {
        id: 'MNT-5010',
        equipmentId: 'EQ-1002',
        date: monthsAgoDate(2, 18),
        type: 'Preventive (PM)',
        workOrder: 'WO-2026-1030',
        ptwNumber: 'PTW-2026-0691',
        technician: 'Eng. Aminu Bello',
        downtimeHours: 6.5,
        cost: 12400,
        partsUsed: 'Dry gas seal filter element, lube oil sample kit',
        summary: 'Completed 60-day dry gas seal panel calibration and bearing temperature loop check.',
        verified: true
      },
      {
        id: 'MNT-5009',
        equipmentId: 'EQ-1008',
        date: monthsAgoDate(3, 9),
        type: 'Statutory Inspection',
        workOrder: 'WO-2026-0998',
        ptwNumber: 'PTW-2026-0642',
        technician: 'Eng. Folake Ogunleye',
        downtimeHours: 2.0,
        cost: 3600,
        partsUsed: 'Hydraulic test hose seal',
        summary: 'ESD partial stroke verification passed at 12.8s closure time (SIL-3 compliant).',
        verified: true
      },
      {
        id: 'MNT-5008',
        equipmentId: 'EQ-1001',
        date: monthsAgoDate(3, 21),
        type: 'Preventive (PM)',
        workOrder: 'WO-2026-0975',
        ptwNumber: 'PTW-2026-0619',
        technician: 'Eng. Chidi Okafor',
        downtimeHours: 5.0,
        cost: 6300,
        partsUsed: 'Barrier fluid 10L, strainer basket',
        summary: 'Plan 53B bladder recharge, suction strainer cleaning, vibration baseline logged.',
        verified: true
      },
      {
        id: 'MNT-5007',
        equipmentId: 'EQ-1005',
        date: monthsAgoDate(4, 12),
        type: 'Turnaround / Overhaul',
        workOrder: 'WO-2026-0942',
        ptwNumber: 'PTW-2026-0588',
        technician: 'Turnaround Mechanical Team',
        downtimeHours: 36.0,
        cost: 31500,
        partsUsed: 'Spiral wound gaskets, tube bundle zinc anodes',
        summary: 'Hydro-jetting of fouled tube bundle and hydrotest at 1.3x MAWP passed zero leaks.',
        verified: true
      },
      {
        id: 'MNT-5006',
        equipmentId: 'EQ-1004',
        date: monthsAgoDate(4, 24),
        type: 'Predictive (NDT/Vibration)',
        workOrder: 'WO-2026-0911',
        ptwNumber: 'PTW-2026-0560',
        technician: 'NDT Inspection Team',
        downtimeHours: 0,
        cost: 8900,
        partsUsed: 'Ultrasonic couplant gel',
        summary: 'UT corrosion mapping on bottom shell and gas boot; minimum remaining wall 18.2 mm.',
        verified: true
      },
      {
        id: 'MNT-5005',
        equipmentId: 'EQ-1014',
        date: monthsAgoDate(5, 8),
        type: 'Predictive (NDT/Vibration)',
        workOrder: 'WO-2026-0880',
        ptwNumber: 'PTW-2026-0525',
        technician: 'Eng. Folake Ogunleye',
        downtimeHours: 0,
        cost: 2950,
        partsUsed: 'Contact cleaner, labeling tags',
        summary: 'Infrared thermography across 11kV busbar compartments; max delta-T 4.2°C (normal).',
        verified: true
      },
      {
        id: 'MNT-5004',
        equipmentId: 'EQ-1006',
        date: monthsAgoDate(5, 19),
        type: 'Statutory Inspection',
        workOrder: 'WO-2026-0854',
        ptwNumber: 'PTW-2026-0499',
        technician: 'Eng. Ibrahim Musa',
        downtimeHours: 0,
        cost: 11200,
        partsUsed: 'Secondary wiper seal clips',
        summary: 'API 653 external inspection; floating roof buoyancy and foam dam integrity confirmed.',
        verified: true
      },
      {
        id: 'MNT-5003',
        equipmentId: 'EQ-1003',
        date: monthsAgoDate(5, 26),
        type: 'Calibration',
        workOrder: 'WO-2026-0831',
        ptwNumber: 'PTW-2026-0472',
        technician: 'Eng. Ngozi Adeyemi',
        downtimeHours: 3.0,
        cost: 3450,
        partsUsed: 'Lead wire seal, nozzle O-ring',
        summary: 'Bench pop-test confirmed lift at 68.1 bar; reseated tight with bubble-tight API 527 pass.',
        verified: true
      }
    ];

    return {
      version: 1,
      companyName: 'Meridian Energy & Petroleum Ltd.',
      equipment,
      faults,
      history,
      lastUpdated: new Date().toISOString()
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.equipment) && Array.isArray(parsed.faults) && Array.isArray(parsed.history)) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('PetroKeep: failed to read localStorage, loading seed data.', err);
    }
    const seed = createSeedData();
    saveStore(seed);
    return seed;
  }

  function saveStore(data) {
    try {
      data.lastUpdated = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('PetroKeep: failed to persist localStorage.', err);
    }
  }

  function resetStore() {
    const seed = createSeedData();
    saveStore(seed);
    return seed;
  }

  function nextId(list, prefix, startNum) {
    let max = startNum;
    for (const item of list) {
      const match = String(item.id || '').match(/(\d+)$/);
      if (match) {
        const n = parseInt(match[1], 10);
        if (n > max) max = n;
      }
    }
    return `${prefix}-${max + 1}`;
  }

  function exportCSV(filename, headers, rows) {
    const escapeCell = (val) => {
      const s = val === null || val === undefined ? '' : String(val);
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const lines = [
      headers.map(escapeCell).join(','),
      ...rows.map((row) => row.map(escapeCell).join(','))
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, filename);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  global.PetroData = {
    STORAGE_KEY,
    FACILITIES,
    CATEGORIES,
    ZONE_CLASSES,
    ASSET_STATUSES,
    CRITICALITY_LEVELS,
    FAULT_CATEGORIES,
    FAULT_SEVERITIES,
    FAULT_STATUSES,
    MAINTENANCE_TYPES,
    toISODate,
    daysFromToday,
    addDaysToISO,
    daysUntil,
    loadStore,
    saveStore,
    resetStore,
    createSeedData,
    nextId,
    exportCSV,
    triggerDownload
  };
})(window);
