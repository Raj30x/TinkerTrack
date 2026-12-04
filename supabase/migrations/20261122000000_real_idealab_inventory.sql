-- =====================================================================================
-- TinkerTrack Database Migration: Real Laboratory Inventory
-- Department: E&TC | IDEA LAB | Modern College of Engineering, Pune-05
-- Generated: 2026-11-22
-- Description: Replaces sample seed data with authentic 2026-27 stock verification inventory.
-- =====================================================================================

DO $$
DECLARE
    -- Category UUID variables
    v_cat_0 UUID;
    v_cat_1 UUID;
    v_cat_2 UUID;
    v_cat_3 UUID;
    v_cat_4 UUID;
    v_cat_5 UUID;
    v_cat_6 UUID;
    v_cat_7 UUID;
    v_cat_8 UUID;
    v_cat_9 UUID;
    v_cat_10 UUID;
    v_cat_11 UUID;
    v_cat_12 UUID;
    v_cat_13 UUID;
    v_cat_14 UUID;

    -- Storage Location UUID variables
    v_loc_dev UUID;
    v_loc_sen UUID;
    v_loc_act UUID;
    v_loc_dsp UUID;
    v_loc_pwr UUID;
    v_loc_cab UUID;
    v_loc_tool UUID;
    v_loc_csm UUID;
BEGIN
    IF EXISTS (SELECT 1 FROM public.borrow_requests)
       OR EXISTS (SELECT 1 FROM public.inventory_transactions) THEN
        RAISE EXCEPTION 'Inventory reseed refused: borrowing or stock history exists. Reconcile this migration against a backup before deploying.';
    END IF;
    -- ---------------------------------------------------------------------------------
    -- 1. CLEAN UP PREVIOUS DEMO SEED DATA
    -- ---------------------------------------------------------------------------------
    DELETE FROM public.borrow_request_items;
    DELETE FROM public.borrow_requests;
    DELETE FROM public.inventory_transactions;
    DELETE FROM public.components;

    -- ---------------------------------------------------------------------------------
    -- 2. SETUP AUTHENTIC LAB CATEGORIES
    -- ---------------------------------------------------------------------------------
    INSERT INTO public.categories (name, slug, description)
    VALUES ('Development Boards & Microcontrollers', 'development-boards', 'Microcontrollers, SBCs, and Linux dev boards (Arduino, Raspberry Pi, STM32, ESP32, BeagleBone, Jetson)')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_0;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Sensors - Environmental', 'sensors-environmental', 'Temperature, humidity, air quality, gas, and barometric pressure sensors')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_1;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Sensors - Motion & Position', 'sensors-motion-position', 'Accelerometers, gyroscopes, IMUs, LiDAR, ultrasonic, and distance sensors')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_2;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Sensors - Light & Sound', 'sensors-light-sound', 'Photodiodes, LDRs, color sensors, and microphone sound modules')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_3;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Sensors - Proximity & Touch', 'sensors-proximity-touch', 'Capacitive touch, IR proximity, and RFID readers')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_4;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Sensors - Water & Soil', 'sensors-water-soil', 'Water level, flow, pH, turbidity, and soil moisture sensors')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_5;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Sensors - Electrical & Energy', 'sensors-electrical-energy', 'Current, voltage, power monitoring, and vibration sensors')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_6;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Actuators & Motors', 'actuators-motors', 'Servo motors, stepper motors, DC gear motors, linear actuators, relays, and pumps')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_7;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Motor Drivers & Controllers', 'motor-drivers', 'High-current stepper drivers, DC motor drivers, and controllers')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_8;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Displays & Visual', 'displays-visual', 'LCD, OLED, TFT touchscreens, alphanumeric displays, and camera modules')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_9;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Power & Batteries', 'power-batteries', 'LiPo battery packs, balance chargers, SMPS, and regulated power adapters')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_10;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Cables & Wires', 'cables-wires', 'Connecting cables, hookup wire bundles, jumper wires, and HDMI cables')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_11;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Connectors & Fasteners', 'connectors-fasteners', 'XT60, JST connectors, ferrule crimp lugs, and cable labeling tags')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_12;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Tools & Lab Equipment', 'tools-equipment', 'Calipers, tachometers, wire strippers, soldering irons, and heat guns')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_13;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Lab Consumables & Accessories', 'lab-consumables', 'Solder wire, flux, heat shrink kits, SD cards, and prototyping PCBs')
    ON CONFLICT (slug) DO UPDATE SET 
        name = EXCLUDED.name,
        description = EXCLUDED.description
    RETURNING id INTO v_cat_14;

    -- ---------------------------------------------------------------------------------
    -- 3. SETUP IDEA LAB STORAGE LOCATIONS
    -- ---------------------------------------------------------------------------------
    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet A', 'Shelf 1', 'Section 1', 'Microcontroller & Development Boards')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_dev;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet A', 'Shelf 2', 'Section 2', 'Sensors & Measurement Modules')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_sen;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet B', 'Shelf 1', 'Section 1', 'Actuators, Motors & Drivers')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_act;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet B', 'Shelf 2', 'Section 2', 'Displays, Cameras & Visual Modules')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_dsp;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet C', 'Shelf 1', 'Section 1', 'LiPo Batteries, Chargers & Power Supplies')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_pwr;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet C', 'Shelf 2', 'Section 2', 'Wires, Cables & Interconnects')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_cab;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet D', 'Shelf 1', 'Section 1', 'Tools, Meters & Soldering Stations')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_tool;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('IDEA Lab (E&TC)', 'Cabinet D', 'Shelf 2', 'Section 2', 'General Consumables, PCBs & Kits')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_csm;

    -- ---------------------------------------------------------------------------------
    -- 4. INSERT REAL LABORATORY COMPONENTS (128 Items)
    -- ---------------------------------------------------------------------------------
    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-DIGITALCAL',
        'Digital Calliper',
        v_cat_13,
        'Mitutoyo',
        'MitoyoMitutoyo 500-196-30',
        'Digital Calliper (MitoyoMitutoyo 500-196-30)',
        'pcs',
        1,
        0,
        1,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'PWR-LIPOBATTER',
        'LiPo Batteries a. GenX 11.1V 3S 8000mAh 40C / 80C Premium Lipo Lithium Polymer Battery',
        v_cat_10,
        'GenX',
        '11.1V 3S 8000mAh 40C',
        'LiPo Batteries a. GenX 11.1V 3S 8000mAh 40C / 80C Premium Lipo Lithium Polymer Battery (11.1V 3S 8000mAh 40C)',
        'pcs',
        2,
        0,
        1,
        'Cabinet C / Shelf 1 / Section 1',
        v_loc_pwr,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'PWR-LIPOBATTER-2',
        'LiPo Batteries b. GenX 22.2V 6S 16000mAh 25C / 50C Premium Lipo Battery with ANTISPARK XT90S CONNECTOR',
        v_cat_10,
        'GenX',
        '22.2V 6S 16000mAh 25C',
        'LiPo Batteries b. GenX 22.2V 6S 16000mAh 25C / 50C Premium Lipo Battery with ANTISPARK XT90S CONNECTOR (22.2V 6S 16000mAh 25C)',
        'pcs',
        3,
        0,
        1,
        'Cabinet C / Shelf 1 / Section 1',
        v_loc_pwr,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'PWR-DUALBALANC',
        'Dual Balance Charger',
        v_cat_10,
        NULL,
        'SKYRC T1000 Maestro 20A AC/DC',
        'Dual Balance Charger (SKYRC T1000 Maestro 20A AC/DC)',
        'pcs',
        1,
        0,
        1,
        'Cabinet C / Shelf 1 / Section 1',
        v_loc_pwr,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-RASPBERRYP',
        'Raspberry Pi 5',
        v_cat_0,
        'Raspberry Pi Foundation',
        '8GB, BCM2712, Arm Cortex-A76, 8GB RAM,',
        'Raspberry Pi 5 (8GB, BCM2712, Arm Cortex-A76, 8GB RAM,)',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-INDUSTRIAL',
        'Industrial HMI for Raspberry Pi 5',
        v_cat_9,
        'Raspberry Pi Foundation',
        'RPI 5 8GB Controller',
        'Industrial HMI for Raspberry Pi 5 (RPI 5 8GB Controller)',
        'pcs',
        3,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-STM32WB55',
        'STM32WB55',
        v_cat_11,
        'STMicroelectronics',
        'Wireless Expansion Development Board',
        'STM32WB55 (Wireless Expansion Development Board)',
        'pcs',
        0,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-STM32',
        'STM32',
        v_cat_0,
        'STMicroelectronics',
        'NUCLEO-F411RE STM32F411RE',
        'STM32 (NUCLEO-F411RE STM32F411RE)',
        'pcs',
        1,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-TACHOMETER',
        'Tachometer Digital',
        v_cat_13,
        'Fluke',
        'Fluke 930 Non-Contact Tachometer',
        'Tachometer Digital (Fluke 930 Non-Contact Tachometer)',
        'pcs',
        2,
        0,
        1,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-ARDUINOUNO',
        'Arduino UNO R4 WiFi',
        v_cat_0,
        'Arduino',
        'Standard',
        'Arduino UNO R4 WiFi',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-USBCABLEFO',
        'USB Cable for Arduino UNO',
        v_cat_11,
        'Arduino',
        'Standard',
        'USB Cable for Arduino UNO',
        'pcs',
        5,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-ARDUINONAN',
        'Arduino Nano',
        v_cat_0,
        'Arduino',
        'Standard',
        'Arduino Nano',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-USBCABLEFO-2',
        'USB Cable for Arduino Nano',
        v_cat_11,
        'Arduino',
        'Standard',
        'USB Cable for Arduino Nano',
        'pcs',
        5,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-ARDUINOMEG',
        'Arduino Mega -16 U2 Board',
        v_cat_0,
        'Arduino',
        'Standard',
        'Arduino Mega -16 U2 Board',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-USBCABLEFO-3',
        'USB Cable for Arduino Mega',
        v_cat_11,
        'Arduino',
        'Standard',
        'USB Cable for Arduino Mega',
        'pcs',
        5,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-RASPBERRYP-2',
        'Raspberry Pi PICO 2 W',
        v_cat_0,
        'Raspberry Pi Foundation',
        'Standard',
        'Raspberry Pi PICO 2 W',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-OFFICALRAS',
        'offical Raspberry Pi 5 Case',
        v_cat_0,
        'Raspberry Pi Foundation',
        'Standard',
        'offical Raspberry Pi 5 Case',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CSM-SANDISKSDC',
        'Sandisk SD card 32GB-Class10',
        v_cat_14,
        'SanDisk',
        'Standard',
        'Sandisk SD card 32GB-Class10',
        'pcs',
        5,
        0,
        1,
        'Cabinet D / Shelf 2 / Section 2',
        v_loc_csm,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-OFFICIALLY',
        'Officially Micro HDMI (Male)to Standrad HDMI Male',
        v_cat_0,
        NULL,
        'Standard',
        'Officially Micro HDMI (Male)to Standrad HDMI Male',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-RASPBERRYP-3',
        'Raspberry Pi PICO 2',
        v_cat_0,
        'Raspberry Pi Foundation',
        'Standard',
        'Raspberry Pi PICO 2',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'PWR-ORIGINALRA',
        'Original Rasperry Pi Power Supply, 5.1 Volt,3Amp',
        v_cat_10,
        NULL,
        'Standard',
        'Original Rasperry Pi Power Supply, 5.1 Volt,3Amp',
        'pcs',
        5,
        0,
        1,
        'Cabinet C / Shelf 1 / Section 1',
        v_loc_pwr,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-ESP32WROOM',
        'ESP32 - WROOM 32 MCU module',
        v_cat_0,
        'Espressif Systems',
        'Standard',
        'ESP32 - WROOM 32 MCU module',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-USBCABLEFO-4',
        'USB Cable for ESP 32',
        v_cat_11,
        NULL,
        'Standard',
        'USB Cable for ESP 32',
        'pcs',
        3,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-BEAGLEBONE',
        'Beagle bone Black',
        v_cat_0,
        'BeagleBoard.org',
        'Standard',
        'Beagle bone Black',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-USBCABLEFO-5',
        'USB Cable forBeagle bone Black',
        v_cat_11,
        'BeagleBoard.org',
        'Standard',
        'USB Cable forBeagle bone Black',
        'pcs',
        2,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'PWR-SMPSFORBEA',
        'SMPS for Beagle bone Black',
        v_cat_10,
        'BeagleBoard.org',
        'Standard',
        'SMPS for Beagle bone Black',
        'pcs',
        5,
        0,
        1,
        'Cabinet C / Shelf 1 / Section 1',
        v_loc_pwr,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-STM32BOARD',
        'STM32Board-STM32F407 Discovery Board',
        v_cat_0,
        'STMicroelectronics',
        'Standard',
        'STM32Board-STM32F407 Discovery Board',
        'pcs',
        2,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-STM32BPARD',
        'STM 32 Bpard F411 black pill boards',
        v_cat_0,
        NULL,
        'Standard',
        'STM 32 Bpard F411 black pill boards',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-JETSONNANO',
        'Jetson Nano Board - Nano Based full Systems',
        v_cat_0,
        'NVIDIA',
        'Standard',
        'Jetson Nano Board - Nano Based full Systems',
        'pcs',
        1,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-TEMPERATUR',
        'Temperature Sensor:DHT11',
        v_cat_1,
        NULL,
        'Standard',
        'Temperature Sensor:DHT11',
        'pcs',
        8,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-LM35',
        'LM35',
        v_cat_1,
        NULL,
        'Standard',
        'LM35',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-DS18B20TEM',
        'DS18 B 20-Temperature sensor',
        v_cat_1,
        NULL,
        'Standard',
        'DS18 B 20-Temperature sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-HUMIDITYSE',
        'Humidity Sensor :DHT22',
        v_cat_1,
        NULL,
        'Standard',
        'Humidity Sensor :DHT22',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-AM2302',
        'AM2302',
        v_cat_1,
        NULL,
        'Standard',
        'AM2302',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-AIRQUALITY',
        'Air Quality Sensor:MQ3',
        v_cat_1,
        NULL,
        'Standard',
        'Air Quality Sensor:MQ3',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-MQ2',
        'MQ2',
        v_cat_1,
        NULL,
        'Standard',
        'MQ2',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-GASSENSORS',
        'Gas Sensors: CO CO Gas Sensor Detector Carbon Monoxide Poisioning Alaram Detector with LCD Display MQ-7',
        v_cat_9,
        NULL,
        'Standard',
        'Gas Sensors: CO CO Gas Sensor Detector Carbon Monoxide Poisioning Alaram Detector with LCD Display MQ-7',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-LPGWINSENM',
        'LPG- WinsenMP-5-24V C3H8 LPG Propane Famable Gas Sensor Metal Cap MQ-5',
        v_cat_1,
        NULL,
        'Standard',
        'LPG- WinsenMP-5-24V C3H8 LPG Propane Famable Gas Sensor Metal Cap MQ-5',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-MQ135AIRQU',
        'MQ-135 Air Quality Sensor',
        v_cat_1,
        NULL,
        'Standard',
        'MQ-135 Air Quality Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-BMP280BARO',
        'BMP 280-Barometric pressure sensor',
        v_cat_1,
        NULL,
        'Standard',
        'BMP 280-Barometric pressure sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-MLX90614IN',
        'MLX90614 Infraed Temerature Sensor',
        v_cat_1,
        NULL,
        'Standard',
        'MLX90614 Infraed Temerature Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-PM25GP2Y10',
        'PM2.5 GP2 Y1010AU0F-PM2.5 Sensor',
        v_cat_1,
        NULL,
        'Standard',
        'PM2.5 GP2 Y1010AU0F-PM2.5 Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-METHENEMQS',
        'Methene -MQ Series (MQ-5 Methene LPG Liquid Propane Gas Sensor Module)',
        v_cat_1,
        NULL,
        'Standard',
        'Methene -MQ Series (MQ-5 Methene LPG Liquid Propane Gas Sensor Module)',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-DUSTSENSOR',
        'Dust Sensor(GP2Y1010AU0F)',
        v_cat_1,
        NULL,
        'Standard',
        'Dust Sensor(GP2Y1010AU0F)',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-PIRMOTIONS',
        'PIR Motion Sensor',
        v_cat_2,
        NULL,
        'Standard',
        'PIR Motion Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-ULTRASONIC',
        'Ultrasonic Sensor (HC - SR04)',
        v_cat_2,
        NULL,
        'Standard',
        'Ultrasonic Sensor (HC - SR04)',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-ACCELEROME',
        'Accelerometer (ADXL 335)',
        v_cat_2,
        NULL,
        'Standard',
        'Accelerometer (ADXL 335)',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-MPU6050',
        'MPU 6050',
        v_cat_2,
        NULL,
        'Standard',
        'MPU 6050',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-VL53L0XTOF',
        'VL53L0X-TOF Senser/motion sensor',
        v_cat_2,
        NULL,
        'Standard',
        'VL53L0X-TOF Senser/motion sensor',
        'pcs',
        0,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-MAGNETOMET',
        'Magnetometer (HMC5883L)',
        v_cat_2,
        NULL,
        'Standard',
        'Magnetometer (HMC5883L)',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-LGT-LDR',
        'LDR',
        v_cat_3,
        NULL,
        'Standard',
        'LDR',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-LGT-UVSENSORDC',
        'UV Sensor-DC3.3V-5V UV Detection Sensor Module Ultraviolet Ray Module for Arduino Sensor',
        v_cat_3,
        'Arduino',
        'Standard',
        'UV Sensor-DC3.3V-5V UV Detection Sensor Module Ultraviolet Ray Module for Arduino Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-LGT-GY302BH175',
        'GY302-BH1750 Light Intensity Sensor',
        v_cat_3,
        NULL,
        'Standard',
        'GY302-BH1750 Light Intensity Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-LGT-TCS34725RG',
        'TCS34725-RGB color sensor',
        v_cat_3,
        NULL,
        'Standard',
        'TCS34725-RGB color sensor',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-LGT-SOUNDSENSO',
        'Sound Sensor ( Microphone Moudle)- Analog Sound Sensor Microphone Module for Adduino',
        v_cat_3,
        NULL,
        'Standard',
        'Sound Sensor ( Microphone Moudle)- Analog Sound Sensor Microphone Module for Adduino',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-PRX-IRSENSOR',
        'IR Sensor',
        v_cat_4,
        NULL,
        'Standard',
        'IR Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-PRX-TTP223CAPA',
        'TTP223- Capacitive Touch Sensor( Smart Elex capacitive Touch)',
        v_cat_4,
        NULL,
        'Standard',
        'TTP223- Capacitive Touch Sensor( Smart Elex capacitive Touch)',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-PRX-RC522RFIDM',
        'RC522 RFID Module and Tag',
        v_cat_4,
        NULL,
        'Standard',
        'RC522 RFID Module and Tag',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-WTR-WATERLEVEL',
        'Water level Sensor -ACEBOTT Water Level Sensor',
        v_cat_5,
        NULL,
        'Standard',
        'Water level Sensor -ACEBOTT Water Level Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-WTR-SOILMOISTU',
        'Soil Moisture Sensor',
        v_cat_5,
        NULL,
        'Standard',
        'Soil Moisture Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-WTR-YFS201WATE',
        'YF-S201water flow sensor',
        v_cat_5,
        NULL,
        'Standard',
        'YF-S201water flow sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-WTR-OPTICALFLO',
        'Optical flow Sensor-V1.0',
        v_cat_5,
        NULL,
        'Standard',
        'Optical flow Sensor-V1.0',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-WTR-PHSENSORLI',
        'PH Sensor- Liquid pH Value Detection Sensor for Arduino',
        v_cat_5,
        'Arduino',
        'Standard',
        'PH Sensor- Liquid pH Value Detection Sensor for Arduino',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-WTR-TURBIDITYS',
        'Turbidity Sensor with Module',
        v_cat_5,
        NULL,
        'Standard',
        'Turbidity Sensor with Module',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ELE-CURRENTSEN',
        'Current Sensor (ACS712)',
        v_cat_6,
        NULL,
        'Standard',
        'Current Sensor (ACS712)',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ELE-VOLTAGESEN',
        'Voltage Sensor -ZMPT101B',
        v_cat_6,
        NULL,
        'Standard',
        'Voltage Sensor -ZMPT101B',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-LGT-KY038CONDE',
        'KY-038condenser mic sound sensor',
        v_cat_3,
        NULL,
        'Standard',
        'KY-038condenser mic sound sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ELE-SW420VIBRA',
        'SW-420Vibration Sensor Module',
        v_cat_6,
        NULL,
        'Standard',
        'SW-420Vibration Sensor Module',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ELE-POWERMENTO',
        'Power Mentoring Sensor',
        v_cat_6,
        NULL,
        'Standard',
        'Power Mentoring Sensor',
        'pcs',
        5,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-SERVOMOTOR',
        'Servo Motor- SG90',
        v_cat_7,
        NULL,
        'Standard',
        'Servo Motor- SG90',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-SERVOMOTOR-2',
        'Servo Motor- MG 996',
        v_cat_7,
        NULL,
        'Standard',
        'Servo Motor- MG 996',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-DCMOTOR12',
        'DCMotor /12',
        v_cat_7,
        NULL,
        'Standard',
        'DCMotor /12',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-STEPPERMOT',
        'Stepper Motor 05V',
        v_cat_7,
        NULL,
        'Standard',
        'Stepper Motor 05V',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-DCMOTOR05V',
        'DCMotor /05V',
        v_cat_7,
        NULL,
        'Standard',
        'DCMotor /05V',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-RELAYMECHA',
        'Relay (Mechanical)',
        v_cat_7,
        NULL,
        'Standard',
        'Relay (Mechanical)',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-RELAYSOLID',
        'Relay (Solid State)',
        v_cat_7,
        NULL,
        'Standard',
        'Relay (Solid State)',
        'pcs',
        0,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-SOLENOIDVA',
        'Solenoid Valves',
        v_cat_7,
        NULL,
        'Standard',
        'Solenoid Valves',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-LED',
        'LED',
        v_cat_7,
        NULL,
        'Standard',
        'LED',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-RGBLED',
        'RGB LED',
        v_cat_7,
        NULL,
        'Standard',
        'RGB LED',
        'pcs',
        0,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-BUZZER',
        'Buzzer',
        v_cat_7,
        NULL,
        'Standard',
        'Buzzer',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-5VSUBMERSI',
        '5v Submersible Warter Pump',
        v_cat_7,
        NULL,
        'Standard',
        '5v Submersible Warter Pump',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-WIRERED',
        'Wire Red',
        v_cat_11,
        NULL,
        'PVC 1Sq/mm(10 m Bundle)',
        'Wire Red (PVC 1Sq/mm(10 m Bundle))',
        'bundle',
        2,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-WIREBLACK',
        'Wire Black',
        v_cat_11,
        NULL,
        'PVC 1Sq/mm(10 m Bundle)',
        'Wire Black (PVC 1Sq/mm(10 m Bundle))',
        'bundle',
        5,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-WIREGREEN',
        'Wire Green',
        v_cat_11,
        NULL,
        'PVC 1Sq/mm(10 m Bundle)',
        'Wire Green (PVC 1Sq/mm(10 m Bundle))',
        'bundle',
        1,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-WIREBLACK-2',
        'Wire Black',
        v_cat_11,
        NULL,
        '2.5 sq.mm',
        'Wire Black (2.5 sq.mm)',
        'pcs',
        2,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-WIRERED-2',
        'Wire Red',
        v_cat_11,
        NULL,
        '2.5 sq.mm',
        'Wire Red (2.5 sq.mm)',
        'pcs',
        2,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-SINGLECORE',
        'Single Core copper cable',
        v_cat_11,
        NULL,
        '0.5 sq mm',
        'Single Core copper cable (0.5 sq mm)',
        'meter',
        15,
        0,
        2,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-WIRESTRIPP',
        'Wire Stripper',
        v_cat_13,
        NULL,
        'Stanely FMHT-096230,automatic',
        'Wire Stripper (Stanely FMHT-096230,automatic)',
        'pcs',
        3,
        0,
        1,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-SOLDERINGI',
        'Soldering Iron',
        v_cat_13,
        NULL,
        '25watt',
        'Soldering Iron (25watt)',
        'pcs',
        10,
        0,
        2,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-SOLDERINGI-2',
        'Soldering Iron',
        v_cat_13,
        NULL,
        '35watt',
        'Soldering Iron (35watt)',
        'pcs',
        10,
        0,
        2,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-ESP32',
        'ESP 32',
        v_cat_0,
        NULL,
        '38 pins',
        'ESP 32 (38 pins)',
        'pcs',
        1,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-ESP32-2',
        'ESP 32',
        v_cat_0,
        NULL,
        '30pins',
        'ESP 32 (30pins)',
        'pcs',
        10,
        0,
        2,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-ARDINOMEGA',
        'Ardino Mega',
        v_cat_7,
        NULL,
        '2560 R3 Board',
        'Ardino Mega (2560 R3 Board)',
        'pcs',
        3,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-JUMPERCABL',
        'Jumper Cable',
        v_cat_11,
        NULL,
        'M-M,F-M,F-F',
        'Jumper Cable (M-M,F-M,F-F)',
        'pcs',
        10,
        0,
        2,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CON-XT60CONNEC',
        'XT60 connectors',
        v_cat_12,
        NULL,
        'M-F PAIR',
        'XT60 connectors (M-F PAIR)',
        'pair',
        10,
        0,
        2,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CON-JSTCONNECT',
        'JST Connector Set',
        v_cat_12,
        NULL,
        '28-12 awg,(set of 20 pcs)',
        'JST Connector Set (28-12 awg,(set of 20 pcs))',
        'set',
        4,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CSM-HEALSINK',
        'Heal Sink',
        v_cat_14,
        NULL,
        '12 Sizes Heat Shrink Tube Kit,840 piecese',
        'Heal Sink (12 Sizes Heat Shrink Tube Kit,840 piecese)',
        'set',
        2,
        0,
        1,
        'Cabinet D / Shelf 2 / Section 2',
        v_loc_csm,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-SOLDERWIRE',
        'Solder Wire',
        v_cat_11,
        NULL,
        ',60/40500 g',
        'Solder Wire (,60/40500 g)',
        'pcs',
        5,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CSM-FLUX',
        'Flux',
        v_cat_14,
        NULL,
        'Yihua solder flux tube,35g',
        'Flux (Yihua solder flux tube,35g)',
        'pcs',
        18,
        0,
        2,
        'Cabinet D / Shelf 2 / Section 2',
        v_loc_csm,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-SPOUNGE',
        'Spounge',
        v_cat_13,
        NULL,
        'soldering cleaning spoung 5.5*5.5cm',
        'Spounge (soldering cleaning spoung 5.5*5.5cm)',
        'pcs',
        10,
        0,
        2,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-LUGKIT',
        'Lug kit',
        v_cat_11,
        NULL,
        '1200 pcs Assortment Ferrule Wire Copper crimp Connector Kit',
        'Lug kit (1200 pcs Assortment Ferrule Wire Copper crimp Connector Kit)',
        'set',
        5,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-ROTARRYENC',
        'Rotarry Encoder',
        v_cat_2,
        NULL,
        '2500PPR',
        'Rotarry Encoder (2500PPR)',
        'pcs',
        7,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-NAMETAG',
        'Name tag',
        v_cat_11,
        NULL,
        'Cable tag sticker',
        'Name tag (Cable tag sticker)',
        'pcs',
        8,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-BN0085',
        'BN0085',
        v_cat_2,
        NULL,
        'Nine-Axis 9 DOF AHRS Sensor Module',
        'BN0085 (Nine-Axis 9 DOF AHRS Sensor Module)',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-TFLUNA8MM',
        'TF -luna (8mm)',
        v_cat_2,
        NULL,
        'Lider & Model :G2 Ranging distcance: 12 m Supply voltage: 5.2 V Working Current: 500mA,Feild of View: 360.Ranging frequency:5000 times per second moto frquency:12Hz',
        'TF -luna (8mm) (Lider & Model :G2 Ranging distcance: 12 m Supply voltage: 5.2 V Working Current: 500mA,Feild of View: 360.Ranging frequency:5000 times per second moto frquency:12Hz)',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-SOLENOID',
        'Solenoid',
        v_cat_7,
        NULL,
        '12vdc',
        'Solenoid (12vdc)',
        'pcs',
        0,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-RELAY',
        'Relay',
        v_cat_7,
        NULL,
        '5 V single channel',
        'Relay (5 V single channel)',
        'pcs',
        10,
        0,
        2,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-RELAY-2',
        'Relay',
        v_cat_7,
        NULL,
        '12 V single channel',
        'Relay (12 V single channel)',
        'pcs',
        10,
        0,
        2,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CSM-FLUX-2',
        'Flux',
        v_cat_14,
        NULL,
        '3a',
        'Flux (3a)',
        'pcs',
        0,
        0,
        1,
        'Cabinet D / Shelf 2 / Section 2',
        v_loc_csm,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DRV-MD30C',
        'MD 30C',
        v_cat_8,
        NULL,
        '30 amp',
        'MD 30C (30 amp)',
        'pcs',
        0,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-L298NMOTOR',
        'L 298N Motor Driver',
        v_cat_13,
        NULL,
        '2amp',
        'L 298N Motor Driver (2amp)',
        'pcs',
        10,
        0,
        2,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'TOOL-DM542MOTOR',
        'DM 542 Motor Driver',
        v_cat_13,
        NULL,
        '4.2amp',
        'DM 542 Motor Driver (4.2amp)',
        'pcs',
        3,
        0,
        1,
        'Cabinet D / Shelf 1 / Section 1',
        v_loc_tool,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-SERVO',
        'Servo',
        v_cat_7,
        NULL,
        '40kg cm',
        'Servo (40kg cm)',
        'pcs',
        9,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-STEPPERMOT-2',
        'Stepper Motor',
        v_cat_7,
        NULL,
        'Nemal17,14kg cm',
        'Stepper Motor (Nemal17,14kg cm)',
        'pcs',
        10,
        0,
        2,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'ACT-DCMOTOR',
        'DC Motor',
        v_cat_7,
        NULL,
        '24v planetary',
        'DC Motor (24v planetary)',
        'pcs',
        0,
        0,
        1,
        'Cabinet B / Shelf 1 / Section 1',
        v_loc_act,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CSM-ZEROPCB',
        'zero pcb',
        v_cat_14,
        NULL,
        '15*9 cm',
        'zero pcb (15*9 cm)',
        'pcs',
        15,
        0,
        2,
        'Cabinet D / Shelf 2 / Section 2',
        v_loc_csm,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DEV-BEAGLEBONE-2',
        'Beagle BoneAI(5 Seats)',
        v_cat_0,
        'BeagleBoard.org',
        'TI AM 5729SoC, AI-Ready Linux SBC',
        'Beagle BoneAI(5 Seats) (TI AM 5729SoC, AI-Ready Linux SBC)',
        'set',
        3,
        0,
        1,
        'Cabinet A / Shelf 1 / Section 1',
        v_loc_dev,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'CAB-BEAGLEBONE',
        'Beagle Bone Black Wireless(5 Seats)',
        v_cat_11,
        'BeagleBoard.org',
        'AM 335x 1GHZ,wi-fi,Blutooth',
        'Beagle Bone Black Wireless(5 Seats) (AM 335x 1GHZ,wi-fi,Blutooth)',
        'set',
        3,
        0,
        1,
        'Cabinet C / Shelf 2 / Section 2',
        v_loc_cab,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-ESP32CAMDE',
        'ESP32 CAM Dev Board (5 set)',
        v_cat_9,
        'Espressif Systems',
        'ESP 32+ OV 2640 Camera,Wi-Fi BT',
        'ESP32 CAM Dev Board (5 set) (ESP 32+ OV 2640 Camera,Wi-Fi BT)',
        'set',
        5,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-RASPBERRIP',
        'RaspberriPi 3 Camara Module (5Sets)',
        v_cat_9,
        NULL,
        'Night Vision,IR LEDs',
        'RaspberriPi 3 Camara Module (5Sets) (Night Vision,IR LEDs)',
        'set',
        3,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-LCD240128',
        'LCD 240*128',
        v_cat_9,
        NULL,
        'LCD240* 128T6963cIcd2401128A-display-Green yellow color Screen',
        'LCD 240*128 (LCD240* 128T6963cIcd2401128A-display-Green yellow color Screen)',
        'pcs',
        1,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-DISPLAY',
        'Display',
        v_cat_9,
        NULL,
        'SPI TFT 3.5'''' LCD Touch Module ILI 9488 Driver 480*320',
        'Display (SPI TFT 3.5'''' LCD Touch Module ILI 9488 Driver 480*320)',
        'pcs',
        3,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-SPARKFUNCO',
        'Spark fun COM-16917',
        v_cat_9,
        'SparkFun',
        'Spark fun COM-16917 Qwiic Alphanumeric Display-Blue',
        'Spark fun COM-16917 (Spark fun COM-16917 Qwiic Alphanumeric Display-Blue)',
        'pcs',
        3,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-DFROBOTGRA',
        'DFRobot Gravity 12C LIS2DW12 Sensor',
        v_cat_2,
        'DFRobot',
        'Triple Axis Accelerometer Sensor',
        'DFRobot Gravity 12C LIS2DW12 Sensor (Triple Axis Accelerometer Sensor)',
        'pcs',
        3,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-MOT-ADAFRIUTTM',
        'Adafriut TMAG5273',
        v_cat_2,
        'Adafruit',
        '3D Hall Effect Magnetometer',
        'Adafriut TMAG5273 (3D Hall Effect Magnetometer)',
        'pcs',
        2,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-ENV-BPM2805V',
        'BPM280-5V',
        v_cat_1,
        NULL,
        'Temprature & Barometric Sensor',
        'BPM280-5V (Temprature & Barometric Sensor)',
        'pcs',
        2,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'SEN-LGT-GY30BH1750',
        'GY-30 BH1750FVI',
        v_cat_3,
        NULL,
        'Digital Light Intensity Illumination Sensor',
        'GY-30 BH1750FVI (Digital Light Intensity Illumination Sensor)',
        'pcs',
        2,
        0,
        1,
        'Cabinet A / Shelf 2 / Section 2',
        v_loc_sen,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, is_active
    ) VALUES (
        'DSP-4PINOLED',
        '4-Pin OLED',
        v_cat_9,
        NULL,
        'Display Module White',
        '4-Pin OLED (Display Module White)',
        'pcs',
        5,
        0,
        1,
        'Cabinet B / Shelf 2 / Section 2',
        v_loc_dsp,
        true
    ) ON CONFLICT (sku) DO UPDATE SET
        name = EXCLUDED.name,
        quantity_on_hand = EXCLUDED.quantity_on_hand,
        description = EXCLUDED.description;

END $$;
