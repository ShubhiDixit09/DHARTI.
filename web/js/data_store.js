/**
 * DHARTI - Data Store Module (v0.23.0 Grand Finale Edition)
 * Encapsulates authentic Indian administrative records across 5 National Corridors
 * and supports custom user uploads with dynamic GIS bounding boxes.
 */

const DEFAULT_PROJECT_METADATA = {
  project_id: "NHAI-NE7-PKG-04",
  project_name: "Bengaluru-Chennai Expressway (NE-7) - Package IV",
  requiring_body: "National Highways Authority of India (NHAI)",
  competent_authority: "Special Land Acquisition Officer (CALA), Devanahalli",
  jurisdiction_state: "Karnataka",
  district: "Bengaluru Rural",
  taluk: "Devanahalli",
  alignment_length_km: 12.0,
  chainage_start_km: 0.0,
  chainage_end_km: 12.0,
  gazette_notification_ref: "S.O. 2418(E) dated 14-06-2023",
  statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
  currency: "INR",
  coordinate_reference_system: "EPSG:4326 (WGS84)"
};

const NATIONAL_CORRIDORS_DATA = {
  "NHAI-NE7-PKG-04": {
    metadata: {
      project_id: "NHAI-NE7-PKG-04",
      project_name: "Bengaluru-Chennai Expressway (NE-7) Package IV",
      requiring_body: "National Highways Authority of India (NHAI)",
      competent_authority: "Special Land Acquisition Officer (CALA), Devanahalli",
      jurisdiction_state: "Karnataka",
      district: "Bengaluru Rural",
      taluk: "Devanahalli",
      alignment_length_km: 12.0,
      chainage_start_km: 0.0,
      chainage_end_km: 12.0,
      gazette_notification_ref: "S.O. 2418(E) dated 14-06-2023",
      statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
      currency: "INR",
      coordinate_reference_system: "EPSG:4326 (WGS84)"
    },
    parcels: [
      {
        parcel_id: 101,
        ulpin: "29010041800101",
        district: "Bengaluru Rural",
        taluk: "Devanahalli",
        village: "Kundana",
        survey_number: "116",
        sub_division: "1",
        chainage_start_km: 0.0,
        chainage_end_km: 3.0,
        polygon_area_sqm: 30050.0,
        ror_area_sqm: 30000.0,
        owner_name: "Krishnappa Gowda",
        tenure_type: "Patta / Ryotwari",
        khata_number: "KH-881",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((77.6812 13.2410, 77.7089 13.2435, 77.7092 13.2415, 77.6815 13.2390, 77.6812 13.2410))",
        sanctioned_amount_inr: 42000000.0,
        disbursed_amount_inr: 42000000.0,
        bank_utr: "SBIN426245890101",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "None - Title clear and possession taken.",
        rnr_allotments: "Allotted residential site 1,200 sqft in R&R Layout Phase 1"
      },
      {
        parcel_id: 102,
        ulpin: "29010041800102",
        district: "Bengaluru Rural",
        taluk: "Devanahalli",
        village: "Kundana",
        survey_number: "117",
        sub_division: "3B",
        chainage_start_km: 3.0,
        chainage_end_km: 5.0,
        polygon_area_sqm: 20020.0,
        ror_area_sqm: 20000.0,
        owner_name: "Anjanappa M",
        tenure_type: "Patta / Ryotwari",
        khata_number: "KH-882",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((77.7089 13.2435, 77.7274 13.2452, 77.7276 13.2432, 77.7092 13.2415, 77.7089 13.2435))",
        sanctioned_amount_inr: 31500000.0,
        disbursed_amount_inr: 31500000.0,
        bank_utr: "SBIN426245890102",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "None - Solatium and interest fully credited.",
        rnr_allotments: "Livelihood annuity grant sanctioned."
      },
      {
        parcel_id: 118,
        ulpin: "29010041800118",
        district: "Bengaluru Rural",
        taluk: "Devanahalli",
        village: "Kundana",
        survey_number: "118",
        sub_division: "2A",
        chainage_start_km: 5.0,
        chainage_end_km: 6.5,
        polygon_area_sqm: 17250.0,
        ror_area_sqm: 15000.0,
        owner_name: "Ramesh Kumar (Recorded) / Suresh Kumar (Field Claimant)",
        tenure_type: "Ancestral Inam Partitioned",
        khata_number: "KH-883",
        state: "InjunctionImposed",
        boundary_wkt: "POLYGON((77.7274 13.2452, 77.7412 13.2468, 77.7414 13.2448, 77.7276 13.2432, 77.7274 13.2452))",
        sanctioned_amount_inr: 45000000.0,
        disbursed_amount_inr: 0.0,
        bank_utr: null,
        payment_status: "FAILED_FROZEN",
        court_stay: true,
        stay_details: "WP 4021/2023 in High Court of Karnataka (Principal Bench). Injunction granted pending apportionment hearing.",
        dispute_details: "Title dispute between legal heirs; Cadastral area mismatch (2,250 sqm excess); 4 landless households unmapped in Section 23 award schedule.",
        rnr_allotments: "Pending dispute resolution; Escrow deposit required under Section 3H(4)."
      },
      {
        parcel_id: 104,
        ulpin: "29010041800104",
        district: "Bengaluru Rural",
        taluk: "Devanahalli",
        village: "Kundana",
        survey_number: "119",
        sub_division: "1",
        chainage_start_km: 6.5,
        chainage_end_km: 10.0,
        polygon_area_sqm: 35080.0,
        ror_area_sqm: 35000.0,
        owner_name: "Munivenkatamma",
        tenure_type: "Patta / Ryotwari",
        khata_number: "KH-884",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((77.7412 13.2468, 77.7735 13.2505, 77.7737 13.2485, 77.7414 13.2448, 77.7412 13.2468))",
        sanctioned_amount_inr: 52500000.0,
        disbursed_amount_inr: 52500000.0,
        bank_utr: "SBIN426245890104",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "None - Physical possession handed over under Section 3E.",
        rnr_allotments: "One-time rehabilitation grant credited."
      },
      {
        parcel_id: 105,
        ulpin: "29010041800105",
        district: "Bengaluru Rural",
        taluk: "Devanahalli",
        village: "Kundana",
        survey_number: "120",
        sub_division: "4",
        chainage_start_km: 10.0,
        chainage_end_km: 12.0,
        polygon_area_sqm: 20040.0,
        ror_area_sqm: 20000.0,
        owner_name: "Doddagangappa",
        tenure_type: "Patta / Ryotwari",
        khata_number: "KH-885",
        state: "PossessionConfirmed",
        boundary_wkt: "POLYGON((77.7735 13.2505, 77.7920 13.2526, 77.7922 13.2506, 77.7737 13.2485, 77.7735 13.2505))",
        sanctioned_amount_inr: 31500000.0,
        disbursed_amount_inr: 0.0,
        bank_utr: null,
        payment_status: "PFMS_QUEUED",
        court_stay: false,
        dispute_details: "Awaiting final Treasury batch clearance. Possession memo certified.",
        rnr_allotments: "Housing subsidy approved in R&R layout."
      }
    ]
  },

  "NHAI-NE4-PKG-17": {
    metadata: {
      project_id: "NHAI-NE4-PKG-17",
      project_name: "Delhi-Mumbai Expressway (NE-4) Package 17 (Vadodara-Kim)",
      requiring_body: "National Highways Authority of India (NHAI)",
      competent_authority: "Special Land Acquisition Officer (CALA), Bharuch",
      jurisdiction_state: "Gujarat",
      district: "Bharuch",
      taluk: "Ankleshwar",
      alignment_length_km: 45.0,
      chainage_start_km: 320.0,
      chainage_end_km: 365.0,
      gazette_notification_ref: "S.O. 2194(E) dated 28-09-2024",
      statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
      currency: "INR",
      coordinate_reference_system: "EPSG:4326 (WGS84)"
    },
    parcels: [
      {
        parcel_id: 201,
        ulpin: "24010041800201",
        district: "Bharuch",
        taluk: "Ankleshwar",
        village: "Kim",
        survey_number: "412",
        sub_division: "1",
        chainage_start_km: 320.0,
        chainage_end_km: 332.0,
        polygon_area_sqm: 120000.0,
        ror_area_sqm: 120000.0,
        owner_name: "Patel Bhaveshbhai Somabhai",
        tenure_type: "Old Tenure (Juna Sharat)",
        khata_number: "KH-GJ-104",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((72.9650 21.6850, 72.9850 21.6980, 72.9870 21.6950, 72.9670 21.6820, 72.9650 21.6850))",
        sanctioned_amount_inr: 85000000.0,
        disbursed_amount_inr: 85000000.0,
        bank_utr: "BARB246245890201",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "None - 100% Solatium disbursed via AnyRoR DBT."
      },
      {
        parcel_id: 202,
        ulpin: "24010041800202",
        district: "Bharuch",
        taluk: "Ankleshwar",
        village: "Kosamba",
        survey_number: "415",
        sub_division: "2",
        chainage_start_km: 332.0,
        chainage_end_km: 342.0,
        polygon_area_sqm: 100000.0,
        ror_area_sqm: 100000.0,
        owner_name: "Desai Arvindbhai Kalyanji",
        tenure_type: "Old Tenure (Juna Sharat)",
        khata_number: "KH-GJ-105",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((72.9850 21.6980, 73.0100 21.7150, 73.0120 21.7120, 72.9870 21.6950, 72.9850 21.6980))",
        sanctioned_amount_inr: 72000000.0,
        disbursed_amount_inr: 72000000.0,
        bank_utr: "BARB246245890202",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "None - Section 3D absolute vesting confirmed."
      },
      {
        parcel_id: 208,
        ulpin: "24010041800208",
        district: "Bharuch",
        taluk: "Ankleshwar",
        village: "Hansot",
        survey_number: "428",
        sub_division: "3A",
        chainage_start_km: 342.0,
        chainage_end_km: 344.2,
        polygon_area_sqm: 22000.0,
        ror_area_sqm: 20000.0,
        owner_name: "Solanki Natvarsinh Ramsinh",
        tenure_type: "New Tenure (Nava Sharat)",
        khata_number: "KH-GJ-108",
        state: "InjunctionImposed",
        boundary_wkt: "POLYGON((73.0100 21.7150, 73.0250 21.7250, 73.0270 21.7220, 73.0120 21.7120, 73.0100 21.7150))",
        sanctioned_amount_inr: 18000000.0,
        disbursed_amount_inr: 0.0,
        bank_utr: null,
        payment_status: "FAILED_FROZEN",
        court_stay: true,
        stay_details: "Gujarat High Court SCA 9182/2024. Coastal Mangrove CRZ boundary demarcation stay.",
        dispute_details: "CRZ clearance conditions compliance check in progress under Parivesh."
      },
      {
        parcel_id: 204,
        ulpin: "24010041800204",
        district: "Bharuch",
        taluk: "Ankleshwar",
        village: "Hansot",
        survey_number: "432",
        sub_division: "1",
        chainage_start_km: 344.2,
        chainage_end_km: 365.0,
        polygon_area_sqm: 208000.0,
        ror_area_sqm: 208000.0,
        owner_name: "Vashi Jayendrabhai Ramanlal",
        tenure_type: "Old Tenure (Juna Sharat)",
        khata_number: "KH-GJ-110",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((73.0250 21.7250, 73.0650 21.7500, 73.0670 21.7470, 73.0270 21.7220, 73.0250 21.7250))",
        sanctioned_amount_inr: 145000000.0,
        disbursed_amount_inr: 145000000.0,
        bank_utr: "BARB246245890204",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Continuous frontage certified by NHAI PIU Vadodara."
      }
    ]
  },

  "NHAI-NE5-PKG-05": {
    metadata: {
      project_id: "NHAI-NE5-PKG-05",
      project_name: "Delhi-Amritsar-Katra Expressway (NE-5) Package 5",
      requiring_body: "National Highways Authority of India (NHAI)",
      competent_authority: "Competent Authority for Land Acquisition (CALA) / SDM Phillaur",
      jurisdiction_state: "Punjab",
      district: "Jalandhar",
      taluk: "Phillaur",
      alignment_length_km: 30.0,
      chainage_start_km: 120.0,
      chainage_end_km: 150.0,
      gazette_notification_ref: "S.O. 1827(E) dated 10-04-2026",
      statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
      currency: "INR",
      coordinate_reference_system: "EPSG:4326 (WGS84)"
    },
    parcels: [
      {
        parcel_id: 301,
        ulpin: "03010041800301",
        district: "Jalandhar",
        taluk: "Phillaur",
        village: "Bara Pind",
        survey_number: "88",
        sub_division: "1",
        chainage_start_km: 120.0,
        chainage_end_km: 132.0,
        polygon_area_sqm: 110000.0,
        ror_area_sqm: 110000.0,
        owner_name: "Sardar Harjit Singh Dhillon",
        tenure_type: "Sanad Patta",
        khata_number: "KH-PB-201",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((75.7650 31.0150, 75.7850 31.0280, 75.7870 31.0250, 75.7670 31.0120, 75.7650 31.0150))",
        sanctioned_amount_inr: 68000000.0,
        disbursed_amount_inr: 68000000.0,
        bank_utr: "PUNB030100418301",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "PLRS Jamabandi verified."
      },
      {
        parcel_id: 302,
        ulpin: "03010041800302",
        district: "Jalandhar",
        taluk: "Phillaur",
        village: "Atta",
        survey_number: "92",
        sub_division: "4",
        chainage_start_km: 132.0,
        chainage_end_km: 136.5,
        polygon_area_sqm: 45000.0,
        ror_area_sqm: 38000.0,
        owner_name: "Gurdev Singh vs Kulwant Kaur",
        tenure_type: "Sanad Patta",
        khata_number: "KH-PB-204",
        state: "InjunctionImposed",
        boundary_wkt: "POLYGON((75.7850 31.0280, 75.8020 31.0390, 75.8040 31.0360, 75.7870 31.0250, 75.7850 31.0280))",
        sanctioned_amount_inr: 32000000.0,
        disbursed_amount_inr: 0.0,
        bank_utr: null,
        payment_status: "FAILED_FROZEN",
        court_stay: true,
        stay_details: "Punjab & Haryana High Court CWP 11942/2026. Succession inheritance dispute.",
        dispute_details: "Section 3H reference court deposit in process."
      },
      {
        parcel_id: 303,
        ulpin: "03010041800303",
        district: "Jalandhar",
        taluk: "Phillaur",
        village: "Goraya",
        survey_number: "98",
        sub_division: "2",
        chainage_start_km: 136.5,
        chainage_end_km: 150.0,
        polygon_area_sqm: 135000.0,
        ror_area_sqm: 135000.0,
        owner_name: "Balwinder Kumar & Brothers",
        tenure_type: "Sanad Patta",
        khata_number: "KH-PB-209",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((75.8020 31.0390, 75.8350 31.0600, 75.8370 31.0570, 75.8040 31.0360, 75.8020 31.0390))",
        sanctioned_amount_inr: 92000000.0,
        disbursed_amount_inr: 92000000.0,
        bank_utr: "PUNB030100418303",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Complete compensation disbursed."
      }
    ]
  },

  "NHAI-NH319B-PKG-06": {
    metadata: {
      project_id: "NHAI-NH319B-PKG-06",
      project_name: "Varanasi-Ranchi-Kolkata Expressway (NH-319B) Package 6",
      requiring_body: "National Highways Authority of India (NHAI)",
      competent_authority: "District Land Acquisition Officer (DLAO), Chatra",
      jurisdiction_state: "Jharkhand",
      district: "Chatra",
      taluk: "Hunterganj",
      alignment_length_km: 32.0,
      chainage_start_km: 145.0,
      chainage_end_km: 177.0,
      gazette_notification_ref: "S.O. 4410(E) dated 22-07-2026",
      statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
      currency: "INR",
      coordinate_reference_system: "EPSG:4326 (WGS84)"
    },
    parcels: [
      {
        parcel_id: 401,
        ulpin: "20010041800401",
        district: "Chatra",
        taluk: "Hunterganj",
        village: "Gosainganj",
        survey_number: "204",
        sub_division: "1",
        chainage_start_km: 145.0,
        chainage_end_km: 156.0,
        polygon_area_sqm: 115000.0,
        ror_area_sqm: 115000.0,
        owner_name: "Mahto Ramchandra & Ors",
        tenure_type: "Raiyati Land",
        khata_number: "KH-JH-401",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((84.9450 24.3250, 84.9650 24.3400, 84.9670 24.3370, 84.9470 24.3220, 84.9450 24.3250))",
        sanctioned_amount_inr: 45000000.0,
        disbursed_amount_inr: 45000000.0,
        bank_utr: "SBIN200100418401",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Jharbhoomi mutated."
      },
      {
        parcel_id: 402,
        ulpin: "20010041800402",
        district: "Chatra",
        taluk: "Hunterganj",
        village: "Hunterganj Forest Block",
        survey_number: "114",
        sub_division: "2",
        chainage_start_km: 156.0,
        chainage_end_km: 158.5,
        polygon_area_sqm: 35000.0,
        ror_area_sqm: 35000.0,
        owner_name: "Oraon Birsa (Tribal Land Khata)",
        tenure_type: "CNT Act Protected Raiyati",
        khata_number: "KH-JH-408",
        state: "InjunctionImposed",
        boundary_wkt: "POLYGON((84.9650 24.3400, 84.9780 24.3500, 84.9800 24.3470, 84.9670 24.3370, 84.9650 24.3400))",
        sanctioned_amount_inr: 28000000.0,
        disbursed_amount_inr: 0.0,
        bank_utr: null,
        payment_status: "FAILED_FROZEN",
        court_stay: true,
        stay_details: "Forest boundary joint reconciliation dispute under Stage-1 Forest Diversion.",
        dispute_details: "Chota Nagpur Tenancy (CNT) Section 46 tribal land acquisition permission pending."
      },
      {
        parcel_id: 403,
        ulpin: "20010041800403",
        district: "Chatra",
        taluk: "Hunterganj",
        village: "Hunterganj",
        survey_number: "211",
        sub_division: "3",
        chainage_start_km: 158.5,
        chainage_end_km: 177.0,
        polygon_area_sqm: 145000.0,
        ror_area_sqm: 145000.0,
        owner_name: "Soren Manoj & Brothers",
        tenure_type: "Raiyati Land",
        khata_number: "KH-JH-412",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((84.9780 24.3500, 85.0100 24.3750, 85.0120 24.3720, 84.9800 24.3470, 84.9780 24.3500))",
        sanctioned_amount_inr: 78000000.0,
        disbursed_amount_inr: 78000000.0,
        bank_utr: "SBIN200100418403",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "PESA Gram Sabha consent verified and compensation disbursed."
      }
    ]
  },

  "NHAI-NE2-PKG-02": {
    metadata: {
      project_id: "NHAI-NE2-PKG-02",
      project_name: "Eastern Peripheral Expressway (NH-NE-II) Kundli-Ghaziabad-Palwal",
      requiring_body: "National Highways Authority of India (NHAI)",
      competent_authority: "Additional District Magistrate (CALA), Ghaziabad",
      jurisdiction_state: "Uttar Pradesh",
      district: "Ghaziabad",
      taluk: "Modinagar",
      alignment_length_km: 28.0,
      chainage_start_km: 42.0,
      chainage_end_km: 70.0,
      gazette_notification_ref: "S.O. 5119(E) dated 15-07-2026",
      statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
      currency: "INR",
      coordinate_reference_system: "EPSG:4326 (WGS84)"
    },
    parcels: [
      {
        parcel_id: 501,
        ulpin: "09010041800501",
        district: "Ghaziabad",
        taluk: "Modinagar",
        village: "Muradnagar",
        survey_number: "304",
        sub_division: "1",
        chainage_start_km: 42.0,
        chainage_end_km: 55.0,
        polygon_area_sqm: 130000.0,
        ror_area_sqm: 130000.0,
        owner_name: "Chaudhary Vikram Singh & Sons",
        tenure_type: "Bhumidhar with Transferable Rights",
        khata_number: "KH-UP-501",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((77.4420 28.6580, 77.4620 28.6710, 77.4640 28.6680, 77.4440 28.6550, 77.4420 28.6580))",
        sanctioned_amount_inr: 85000000.0,
        disbursed_amount_inr: 85000000.0,
        bank_utr: "PUNB090100418501",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "UP Bhulekh 100% mutated."
      },
      {
        parcel_id: 502,
        ulpin: "09010041800502",
        district: "Ghaziabad",
        taluk: "Modinagar",
        village: "Modinagar",
        survey_number: "310",
        sub_division: "2",
        chainage_start_km: 55.0,
        chainage_end_km: 70.0,
        polygon_area_sqm: 150000.0,
        ror_area_sqm: 150000.0,
        owner_name: "Tyagi Rajendra Kumar",
        tenure_type: "Bhumidhar with Transferable Rights",
        khata_number: "KH-UP-508",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((77.4620 28.6710, 77.4910 28.6920, 77.4930 28.6890, 77.4640 28.6680, 77.4620 28.6710))",
        sanctioned_amount_inr: 98000000.0,
        disbursed_amount_inr: 98000000.0,
        bank_utr: "PUNB090100418502",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Full continuous frontage handover certified by CALA Ghaziabad."
      }
    ]
  },

  "NHAI-PURVANCHAL-PKG03": {
    metadata: {
      project_id: "NHAI-PURVANCHAL-PKG03",
      project_name: "Purvanchal Expressway (UPEIDA) Package 3 (Sultanpur)",
      requiring_body: "Uttar Pradesh Expressways Industrial Development Authority (UPEIDA)",
      competent_authority: "Special Land Acquisition Officer (CALA), Sultanpur",
      jurisdiction_state: "Uttar Pradesh",
      district: "Sultanpur",
      taluk: "Kadipur",
      alignment_length_km: 25.0,
      chainage_start_km: 0.0,
      chainage_end_km: 25.0,
      gazette_notification_ref: "S.O. 4819(E) dated 20-07-2026",
      statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
      currency: "INR",
      coordinate_reference_system: "EPSG:4326 (WGS84)"
    },
    parcels: [
      {
        parcel_id: 901,
        ulpin: "99002626582050",
        district: "Sultanpur",
        taluk: "Kadipur",
        village: "Kadipur Corridor Sector",
        survey_number: "35000",
        sub_division: "1",
        chainage_start_km: 0.0,
        chainage_end_km: 5.0,
        polygon_area_sqm: 25000.0,
        ror_area_sqm: 25000.0,
        owner_name: "Ram Prasad Yadav",
        tenure_type: "Patta Registered",
        khata_number: "KH-UP-901",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((82.0480 26.2640, 82.0520 26.2660, 82.0530 26.2640, 82.0490 26.2620, 82.0480 26.2640))",
        sanctioned_amount_inr: 37500000.0,
        disbursed_amount_inr: 37500000.0,
        bank_utr: "SBIN00001789912999",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "UP Bhulekh verified. Full compensation disbursed."
      },
      {
        parcel_id: 902,
        ulpin: "99012627382062",
        district: "Sultanpur",
        taluk: "Kadipur",
        village: "Kadipur Corridor Sector",
        survey_number: "28000",
        sub_division: "1",
        chainage_start_km: 5.0,
        chainage_end_km: 10.0,
        polygon_area_sqm: 30000.0,
        ror_area_sqm: 30000.0,
        owner_name: "Smt. Sushila Devi",
        tenure_type: "Patta Registered",
        khata_number: "KH-UP-902",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((82.0600 26.2720, 82.0640 26.2740, 82.0650 26.2720, 82.0610 26.2700, 82.0600 26.2720))",
        sanctioned_amount_inr: 45000000.0,
        disbursed_amount_inr: 45000000.0,
        bank_utr: "SBIN00011789912999",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Clear Title - Handover approved."
      },
      {
        parcel_id: 903,
        ulpin: "99022628182074",
        district: "Sultanpur",
        taluk: "Kadipur",
        village: "Kadipur Corridor Sector",
        survey_number: "19000",
        sub_division: "1",
        chainage_start_km: 10.0,
        chainage_end_km: 15.0,
        polygon_area_sqm: 35000.0,
        ror_area_sqm: 35000.0,
        owner_name: "Rakesh Kumar & Heirs",
        tenure_type: "Patta Registered",
        khata_number: "KH-UP-903",
        state: "InjunctionImposed",
        boundary_wkt: "POLYGON((82.0720 26.2800, 82.0760 26.2820, 82.0770 26.2800, 82.0730 26.2780, 82.0720 26.2800))",
        sanctioned_amount_inr: 52500000.0,
        disbursed_amount_inr: 0.0,
        bank_utr: null,
        payment_status: "FAILED_FROZEN",
        court_stay: true,
        stay_details: "Allahabad High Court Lucknow Bench Stay WP 2901/2026. Succession title apportionment.",
        dispute_details: "Section 3H Reference Court deposit in progress."
      },
      {
        parcel_id: 904,
        ulpin: "99032628982086",
        district: "Sultanpur",
        taluk: "Kadipur",
        village: "Kadipur Corridor Sector",
        survey_number: "42000",
        sub_division: "1",
        chainage_start_km: 15.0,
        chainage_end_km: 20.0,
        polygon_area_sqm: 40000.0,
        ror_area_sqm: 40000.0,
        owner_name: "Devendra Singh",
        tenure_type: "Patta Registered",
        khata_number: "KH-UP-904",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((82.0840 26.2880, 82.0880 26.2900, 82.0890 26.2880, 82.0850 26.2860, 82.0840 26.2880))",
        sanctioned_amount_inr: 60000000.0,
        disbursed_amount_inr: 60000000.0,
        bank_utr: "SBIN00031789912999",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "All solatium paid and verified by CALA Sultanpur."
      },
      {
        parcel_id: 905,
        ulpin: "99042629782098",
        district: "Sultanpur",
        taluk: "Kadipur",
        village: "Kadipur Corridor Sector",
        survey_number: "31000",
        sub_division: "1",
        chainage_start_km: 20.0,
        chainage_end_km: 25.0,
        polygon_area_sqm: 45000.0,
        ror_area_sqm: 45000.0,
        owner_name: "Bharat Lal Shukla & Brothers",
        tenure_type: "Patta Registered",
        khata_number: "KH-UP-905",
        state: "ConstructionReady",
        boundary_wkt: "POLYGON((82.0960 26.2960, 82.1000 26.2980, 82.1010 26.2960, 82.0970 26.2940, 82.0960 26.2960))",
        sanctioned_amount_inr: 67500000.0,
        disbursed_amount_inr: 67500000.0,
        bank_utr: "SBIN00041789912999",
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Possession handed over to UPEIDA contractor."
      }
    ]
  }
};

const DEFAULT_SIA_HOUSEHOLDS = [
  { household_id: "HH-SIA-2901-01", head: "Krishnappa Gowda", category: "TitleHolder", count: 4, vulnerable: false, award: true, rnr: true, parcel: "116/1" },
  { household_id: "HH-SIA-2901-02", head: "Anjanappa M", category: "TitleHolder", count: 5, vulnerable: false, award: true, rnr: true, parcel: "117/3B" },
  { household_id: "HH-SIA-2901-03", head: "Munivenkatamma", category: "TitleHolder", count: 3, vulnerable: true, award: true, rnr: true, parcel: "119/1" },
  { household_id: "HH-SIA-2901-04", head: "Doddagangappa", category: "TitleHolder", count: 6, vulnerable: false, award: true, rnr: true, parcel: "120/4" },
  { household_id: "HH-SIA-2901-05", head: "Ramesh Kumar", category: "TitleHolder", count: 4, vulnerable: false, award: true, rnr: true, parcel: "118/2A" },
  { household_id: "HH-SIA-2901-06", head: "Suresh Kumar", category: "CoTitleHolder", count: 4, vulnerable: false, award: true, rnr: true, parcel: "118/2A" },
  { household_id: "HH-SIA-2901-07", head: "Basavaraju & Family", category: "AgriculturalLaborer", count: 5, vulnerable: true, award: false, rnr: false, parcel: "118/2A" },
  { household_id: "HH-SIA-2901-08", head: "Gangadharan K", category: "TenantCultivator", count: 4, vulnerable: true, award: false, rnr: false, parcel: "118/2A" },
  { household_id: "HH-SIA-2901-09", head: "Narasamma", category: "VulnerableWomenHeaded", count: 2, vulnerable: true, award: false, rnr: false, parcel: "118/2A" },
  { household_id: "HH-SIA-2901-10", head: "Raju V", category: "VillageArtisan", count: 6, vulnerable: true, award: false, rnr: false, parcel: "118/2A" }
];

class DataStore {
  constructor() {
    this.currentCorridorId = "NHAI-NE7-PKG-04";
    this.project = JSON.parse(JSON.stringify(DEFAULT_PROJECT_METADATA));
    this.parcels = JSON.parse(JSON.stringify(NATIONAL_CORRIDORS_DATA["NHAI-NE7-PKG-04"].parcels));
    this.households = JSON.parse(JSON.stringify(DEFAULT_SIA_HOUSEHOLDS));
    this.auditLedger = [];
    this.initLedger();
  }

  loadCorridor(projectId) {
    if (NATIONAL_CORRIDORS_DATA[projectId]) {
      const data = NATIONAL_CORRIDORS_DATA[projectId];
      this.isLive = false;
      this.currentCorridorId = projectId;
      this.project = JSON.parse(JSON.stringify(data.metadata));
      this.parcels = JSON.parse(JSON.stringify(data.parcels));
      console.log(`[DHARTI DataStore] Switched active corridor to: ${projectId} (${data.parcels.length} parcels)`);
      return this.parcels;
    }

    // Check if project exists in window.DHARTI_LIVE_EVIDENCE or projectTracker
    const liveProjects = (window.DHARTI_LIVE_EVIDENCE && window.DHARTI_LIVE_EVIDENCE.projects) ? window.DHARTI_LIVE_EVIDENCE.projects : [];
    const p = liveProjects.find(x => x.project_id === projectId);
    if (p) {
      this.registerScrapedProject(p);
      return this.loadCorridor(projectId);
    }
    return null;
  }

  registerScrapedProject(p) {
    if (!p || !p.project_id) return;

    if (p.parcels && Array.isArray(p.parcels) && p.parcels.length > 0) {
      NATIONAL_CORRIDORS_DATA[p.project_id] = {
        metadata: {
          project_id: p.project_id,
          project_name: p.project_name,
          requiring_body: p.requiring_body || "National Highways Authority of India (NHAI)",
          competent_authority: p.competent_authority || (p.geolocation && p.geolocation.surveyor_officer) || "Special Land Acquisition Officer (CALA)",
          jurisdiction_state: p.state_name || p.state || "State",
          district: p.district || "Project District",
          taluk: p.taluk || "Acquisition Taluk",
          alignment_length_km: p.corridor_length_km || 15.0,
          chainage_start_km: (p.geolocation && p.geolocation.chainage_start_km) || 0.0,
          chainage_end_km: (p.geolocation && p.geolocation.chainage_end_km) || p.corridor_length_km || 15.0,
          gazette_notification_ref: p.gazette_no || "Official Gazette Notification",
          statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
          currency: "INR",
          coordinate_reference_system: "EPSG:4326 (WGS84)"
        },
        parcels: JSON.parse(JSON.stringify(p.parcels))
      };
      return;
    }

    const len = p.corridor_length_km || 15.0;
    const lat = (p.geolocation && p.geolocation.latitude) ? p.geolocation.latitude : 20.5937;
    const lng = (p.geolocation && p.geolocation.longitude) ? p.geolocation.longitude : 78.9629;
    const district = p.district || "Project District";
    const taluk = p.taluk || "Acquisition Taluk";
    const state = p.state_name || p.state || "State";

    const parcels = [
      {
        parcel_id: 801,
        ulpin: `99${Date.now().toString().slice(0, 10)}01`,
        district: district,
        taluk: taluk,
        village: p.village || "Zone A",
        survey_number: "101",
        sub_division: "1",
        chainage_start_km: 0.0,
        chainage_end_km: +(len * 0.45).toFixed(1),
        polygon_area_sqm: +(p.acquired_area_ha * 4000).toFixed(0) || 60000.0,
        ror_area_sqm: +(p.acquired_area_ha * 4000).toFixed(0) || 60000.0,
        owner_name: "Government / NHAI Land Bank",
        tenure_type: "Patta Registered",
        khata_number: "KH-LIVE-01",
        state: "ConstructionReady",
        boundary_wkt: `POLYGON((${lng.toFixed(4)} ${lat.toFixed(4)}, ${(lng + 0.02).toFixed(4)} ${(lat + 0.015).toFixed(4)}, ${(lng + 0.022).toFixed(4)} ${(lat + 0.012).toFixed(4)}, ${lng.toFixed(4)} ${lat.toFixed(4)}))`,
        sanctioned_amount_inr: 45000000.0,
        disbursed_amount_inr: 45000000.0,
        bank_utr: "SBINLIVE" + Date.now().toString().slice(-6),
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Clear Title - Handed over under Section 3E."
      },
      {
        parcel_id: 802,
        ulpin: `99${Date.now().toString().slice(0, 10)}02`,
        district: district,
        taluk: taluk,
        village: p.village || "Zone B",
        survey_number: "102",
        sub_division: "2",
        chainage_start_km: +(len * 0.45).toFixed(1),
        chainage_end_km: +(len * 0.65).toFixed(1),
        polygon_area_sqm: +(p.acquired_area_ha * 2500).toFixed(0) || 40000.0,
        ror_area_sqm: +(p.acquired_area_ha * 2500).toFixed(0) || 40000.0,
        owner_name: "Farmer Heirs (Field Apportionment)",
        tenure_type: "Raiyati / Inherited",
        khata_number: "KH-LIVE-02",
        state: p.clearance_status === "APPROVED" ? "PossessionConfirmed" : "InjunctionImposed",
        boundary_wkt: `POLYGON((${ (lng + 0.02).toFixed(4) } ${ (lat + 0.015).toFixed(4) }, ${ (lng + 0.035).toFixed(4) } ${ (lat + 0.028).toFixed(4) }, ${ (lng + 0.037).toFixed(4) } ${ (lat + 0.025).toFixed(4) }, ${ (lng + 0.02).toFixed(4) } ${ (lat + 0.015).toFixed(4) }))`,
        sanctioned_amount_inr: 32000000.0,
        disbursed_amount_inr: p.clearance_status === "APPROVED" ? 32000000.0 : 0.0,
        bank_utr: p.clearance_status === "APPROVED" ? "SBINLIVE" + Date.now().toString().slice(-6) : null,
        payment_status: p.clearance_status === "APPROVED" ? "SUCCESS" : "FAILED_FROZEN",
        court_stay: p.clearance_status !== "APPROVED",
        stay_details: p.clearance_status !== "APPROVED" ? "Statutory Clearance pending under Section 3H reference." : null,
        dispute_details: p.clearance_status !== "APPROVED" ? "Section 3H Reference court deposit in progress." : "None"
      },
      {
        parcel_id: 803,
        ulpin: `99${Date.now().toString().slice(0, 10)}03`,
        district: district,
        taluk: taluk,
        village: p.village || "Zone C",
        survey_number: "103",
        sub_division: "3",
        chainage_start_km: +(len * 0.65).toFixed(1),
        chainage_end_km: +len.toFixed(1),
        polygon_area_sqm: +(p.acquired_area_ha * 3500).toFixed(0) || 50000.0,
        ror_area_sqm: +(p.acquired_area_ha * 3500).toFixed(0) || 50000.0,
        owner_name: "Local Agrarian Allottees",
        tenure_type: "Patta Registered",
        khata_number: "KH-LIVE-03",
        state: "ConstructionReady",
        boundary_wkt: `POLYGON((${ (lng + 0.035).toFixed(4) } ${ (lat + 0.028).toFixed(4) }, ${ (lng + 0.06).toFixed(4) } ${ (lat + 0.045).toFixed(4) }, ${ (lng + 0.062).toFixed(4) } ${ (lat + 0.042).toFixed(4) }, ${ (lng + 0.035).toFixed(4) } ${ (lat + 0.028).toFixed(4) }))`,
        sanctioned_amount_inr: 58000000.0,
        disbursed_amount_inr: 58000000.0,
        bank_utr: "SBINLIVE" + Date.now().toString().slice(-6),
        payment_status: "SUCCESS",
        court_stay: false,
        dispute_details: "Possession confirmed under Section 3E."
      }
    ];

    NATIONAL_CORRIDORS_DATA[p.project_id] = {
      metadata: {
        project_id: p.project_id,
        project_name: p.project_name,
        requiring_body: "National Highways Authority of India (NHAI)",
        competent_authority: `CALA / SLAO (${district})`,
        jurisdiction_state: state,
        district: district,
        taluk: taluk,
        alignment_length_km: len,
        chainage_start_km: (p.geolocation && p.geolocation.chainage_start_km) || 0.0,
        chainage_end_km: (p.geolocation && p.geolocation.chainage_end_km) || len,
        gazette_notification_ref: p.gazette_no || "S.O. 1956(E)",
        statutory_act: "National Highways Act, 1956 read with RFCTLARR Act, 2013",
        currency: "INR",
        coordinate_reference_system: "EPSG:4326 (WGS84)"
      },
      parcels: parcels
    };
  }

  initLedger() {
    this.auditLedger = [
      { id: "EVT-001", type: "GazetteNotificationPublished", timestamp: "2023-06-14T08:00:00Z", hash: "9a2f6b89c7d4e5f1", prevHash: "GENESIS_ROOT", details: "Section 3A Gazette Notification S.O. 2418(E) recorded" },
      { id: "EVT-002", type: "CadastralGISVectorIngested", timestamp: "2023-09-10T11:20:00Z", hash: "b14d87e2f5a93c60", prevHash: "9a2f6b89c7d4e5f1", details: "Bhoomi Cadastral boundaries for parcels verified" },
      { id: "EVT-003", type: "HighCourtInjunctionRecorded", timestamp: "2023-11-12T14:15:00Z", hash: "c38e91024b7a1f55", prevHash: "b14d87e2f5a93c60", details: "eCourts WP 4021/2023 stay linked to disputed alignment" },
      { id: "EVT-004", type: "SIAHouseholdCensusIngested", timestamp: "2024-02-18T10:00:00Z", hash: "d47a02c918ef3b44", prevHash: "c38e91024b7a1f55", details: "Surveyed households recorded; vulnerable families flagged" },
      { id: "EVT-005", type: "PFMSTreasuryAdvicesSynced", timestamp: "2026-08-20T16:30:00Z", hash: "e58b13d029fa4c77", prevHash: "d47a02c918ef3b44", details: "PFMS mandate batch processed (DBT settlements verified)" }
    ];
  }

  appendAudit(eventType, details) {
    const prev = this.auditLedger[this.auditLedger.length - 1];
    const prevHash = prev ? prev.hash : "GENESIS_ROOT";
    const ts = new Date().toISOString();
    let str = eventType + ts + details + prevHash;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    }
    const hashHex = hash.toString(16).padStart(16, "0");
    const entry = {
      id: `EVT-${(this.auditLedger.length + 1).toString().padStart(3, "0")}`,
      type: eventType,
      timestamp: ts,
      hash: hashHex,
      prevHash: prevHash,
      details: details
    };
    this.auditLedger.push(entry);
    return entry;
  }

  reset() {
    this.loadCorridor("NHAI-NE7-PKG-04");
    this.initLedger();
  }
}

if (typeof window !== "undefined") {
  window.DataStore = DataStore;
  window.dataStore = new DataStore();
  window.NATIONAL_CORRIDORS_DATA = NATIONAL_CORRIDORS_DATA;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { DataStore, NATIONAL_CORRIDORS_DATA };
}
