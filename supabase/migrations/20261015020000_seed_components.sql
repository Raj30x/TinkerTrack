-- =====================================================================================
-- TinkerTrack Database Migration: Phase 02 Development Seed Data
-- Migration Version: 20261015020000
-- Target Engine: PostgreSQL 15+ / Supabase
-- Description: Authentic development-only components seed for electronics laboratories.
--              Includes Resistors, Capacitors, ICs, Sensors, Dev Boards, Connectors,
--              and Power Components with exact industry part numbers and specs.
-- =====================================================================================

DO $$
DECLARE
    -- Category UUIDs
    v_cat_res UUID;
    v_cat_cap UUID;
    v_cat_ic  UUID;
    v_cat_sen UUID;
    v_cat_dev UUID;
    v_cat_con UUID;
    v_cat_pwr UUID;

    -- Storage Location UUIDs
    v_loc_a11 UUID;
    v_loc_a12 UUID;
    v_loc_a21 UUID;
    v_loc_b11 UUID;
    v_loc_b21 UUID;
    v_loc_c11 UUID;
    v_loc_c21 UUID;
    v_loc_d11 UUID;
BEGIN
    -- =================================================================================
    -- 1. SEED CATEGORIES
    -- =================================================================================

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Resistors', 'resistors', 'Fixed, variable, and precision through-hole and surface-mount resistors')
    ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_cat_res;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Capacitors', 'capacitors', 'Ceramic, electrolytic, tantalum, and film capacitors for filtering and decoupling')
    ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_cat_cap;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Integrated Circuits', 'integrated-circuits', 'Analog, digital, microcontrollers, timers, op-amps, and logic ICs')
    ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_cat_ic;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Sensors', 'sensors', 'Environmental, inertial, optical, acoustic, and proximity transducer modules')
    ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_cat_sen;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Development Boards', 'development-boards', 'Microcontroller and FPGA prototyping boards, dev kits, and compute modules')
    ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_cat_dev;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Connectors', 'connectors', 'Pin headers, terminal blocks, USB breakouts, and board-to-wire interconnects')
    ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_cat_con;

    INSERT INTO public.categories (name, slug, description)
    VALUES ('Power Components', 'power-components', 'Linear regulators, switching buck/boost converters, MOSFETs, and power diodes')
    ON CONFLICT (slug) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_cat_pwr;

    -- =================================================================================
    -- 2. SEED STORAGE LOCATIONS (Lab Cabinets & Bins)
    -- =================================================================================

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet A', 'Shelf 1', 'Bin R-01', 'Primary resistor drawer for standard through-hole passives')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_a11;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet A', 'Shelf 1', 'Bin R-02', 'SMD passives tape reel storage')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_a12;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet A', 'Shelf 2', 'Bin C-01', 'Capacitors and ceramic decoupling components')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_a21;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet B', 'Shelf 1', 'Bin IC-01', 'Anti-static IC tubes and trays for DIP/SOIC packages')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_b11;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet B', 'Shelf 2', 'Bin S-01', 'Sensor evaluation modules and breakout boards')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_b21;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet C', 'Shelf 1', 'Bin D-01', 'Secured microcontroller and embedded dev boards')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_c11;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet C', 'Shelf 2', 'Bin CN-01', 'Interconnects, pin headers, and cable assemblies')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_c21;

    INSERT INTO public.storage_locations (lab_name, cabinet, shelf, bin, description)
    VALUES ('Electronics Lab A', 'Cabinet D', 'Shelf 1', 'Bin P-01', 'Power transistors, regulators, and heat-sink assemblies')
    ON CONFLICT (lab_name, cabinet, shelf, bin) DO UPDATE SET description = EXCLUDED.description
    RETURNING id INTO v_loc_d11;

    -- =================================================================================
    -- 3. SEED COMPONENTS: RESISTORS
    -- =================================================================================

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, manufacturer_part_number, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, datasheet_url, is_active
    ) VALUES
    (
        'RES-10K-025W', '10 kΩ 0.25W Metal Film Resistor', v_cat_res,
        'Yageo', 'MF0207FTE52-10K', 'Through-Hole Axial',
        'Precision 10 kOhm metal film resistor with 1% tolerance, 250mW rating. Standard pull-up/pull-down resistor.',
        'pcs', 500, 0, 50, 'Cabinet A / Shelf 1 / Bin R-01', v_loc_a11,
        'https://www.yageo.com/en/Product/Index/datasheet/r_film', true
    ),
    (
        'RES-220-0805', '220 Ω 0.125W 0805 SMD Resistor', v_cat_res,
        'Panasonic', 'ERJ-6GEYJ221V', 'SMD 0805',
        '220 Ohm thick film surface mount resistor with 5% tolerance. Ideal for LED current-limiting from 3.3V/5V rails.',
        'pcs', 400, 0, 40, 'Cabinet A / Shelf 1 / Bin R-02', v_loc_a12,
        'https://industrial.panasonic.com/cdbs/www-data/pdf/RDA0000/AOA0000C86.pdf', true
    ),
    (
        'RES-1K-0603', '1 kΩ 0.1W 0603 SMD Resistor', v_cat_res,
        'Vishay Dale', 'CRCW06031K00FKEA', 'SMD 0603',
        '1 kOhm thick film chip resistor, 1% tolerance, 100mW power rating. Automotive grade AEC-Q200 qualified.',
        'pcs', 350, 0, 30, 'Cabinet A / Shelf 1 / Bin R-02', v_loc_a12,
        'https://www.vishay.com/docs/20035/dcrcwe3.pdf', true
    ),
    (
        'RES-100-025W', '100 Ω 0.25W Metal Film Resistor', v_cat_res,
        'Yageo', 'MF0207FTE52-100R', 'Through-Hole Axial',
        '100 Ohm precision metal film resistor with 1% tolerance, low noise, and stable temperature coefficient.',
        'pcs', 300, 0, 30, 'Cabinet A / Shelf 1 / Bin R-01', v_loc_a11,
        'https://www.yageo.com/en/Product/Index/datasheet/r_film', true
    )
    ON CONFLICT (sku) DO NOTHING;

    -- =================================================================================
    -- 4. SEED COMPONENTS: CAPACITORS
    -- =================================================================================

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, manufacturer_part_number, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, datasheet_url, is_active
    ) VALUES
    (
        'CAP-100NF-0805', '100 nF 50V X7R 0805 MLCC', v_cat_cap,
        'KEMET', 'C0805C104K5RACTU', 'SMD 0805',
        '0.1 µF (100nF) multilayer ceramic capacitor (MLCC), 50V rated, X7R dielectric, ±10% tolerance. Essential power rail decoupling.',
        'pcs', 450, 0, 50, 'Cabinet A / Shelf 2 / Bin C-01', v_loc_a21,
        'https://content.kemet.com/datasheets/KEM_C1002_X7R_SMD.pdf', true
    ),
    (
        'CAP-10UF-25V', '10 µF 25V Radial Aluminum Electrolytic', v_cat_cap,
        'Nichicon', 'UVR1E100MDD', 'Radial Can 5x11mm',
        '10 µF 25V miniature aluminum electrolytic capacitor, 85°C rated, 20% tolerance. Suitable for power supply bulk filtering.',
        'pcs', 150, 0, 20, 'Cabinet A / Shelf 2 / Bin C-01', v_loc_a21,
        'https://www.nichicon.co.jp/english/products/pdf/e-uvr.pdf', true
    ),
    (
        'CAP-22PF-0603', '22 pF 50V C0G 0603 Ceramic Capacitor', v_cat_cap,
        'Murata', 'GRM1885C1H220JA01D', 'SMD 0603',
        '22 pF 50V C0G (NP0) ultra-stable ceramic capacitor. Designed for crystal oscillator load capacitance.',
        'pcs', 200, 0, 25, 'Cabinet A / Shelf 2 / Bin C-01', v_loc_a21,
        'https://www.murata.com/en-global/products/productdetail?partno=GRM1885C1H220JA01%23', true
    ),
    (
        'CAP-470UF-35V', '470 µF 35V Low-ESR Electrolytic', v_cat_cap,
        'Panasonic', 'EEU-FR1V471', 'Radial Can 10x16mm',
        '470 µF 35V low impedance, long life (10,000h @ 105°C) electrolytic capacitor for DC-DC buck converters.',
        'pcs', 80, 0, 15, 'Cabinet A / Shelf 2 / Bin C-01', v_loc_a21,
        'https://industrial.panasonic.com/cdbs/www-data/pdf/RDF0000/ABA0000C1259.pdf', true
    )
    ON CONFLICT (sku) DO NOTHING;

    -- =================================================================================
    -- 5. SEED COMPONENTS: INTEGRATED CIRCUITS
    -- =================================================================================

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, manufacturer_part_number, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, datasheet_url, is_active
    ) VALUES
    (
        'IC-NE555P', 'NE555 Precision Timer IC', v_cat_ic,
        'Texas Instruments', 'NE555P', 'DIP-8',
        'Industry-standard precision timer capable of producing accurate time delays or oscillation in astable or monostable modes.',
        'pcs', 85, 0, 15, 'Cabinet B / Shelf 1 / Bin IC-01', v_loc_b11,
        'https://www.ti.com/lit/ds/symlink/ne555.pdf', true
    ),
    (
        'IC-LM358N', 'LM358 Dual Operational Amplifier', v_cat_ic,
        'Texas Instruments', 'LM358N/NOPB', 'DIP-8',
        'Dual low-power operational amplifier designed to operate from a single supply over a wide range of voltages (3V to 32V).',
        'pcs', 60, 0, 12, 'Cabinet B / Shelf 1 / Bin IC-01', v_loc_b11,
        'https://www.ti.com/lit/ds/symlink/lm358.pdf', true
    ),
    (
        'IC-ATMEGA328P', 'ATmega328P 8-Bit AVR Microcontroller', v_cat_ic,
        'Microchip', 'ATMEGA328P-PU', 'DIP-28',
        'High-performance picoPower 8-bit AVR RISC microcontroller with 32KB ISP Flash, 2KB SRAM, 1KB EEPROM, and 23 GPIO pins.',
        'pcs', 45, 0, 10, 'Cabinet B / Shelf 1 / Bin IC-01', v_loc_b11,
        'https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf', true
    ),
    (
        'IC-74HC595N', '74HC595 8-Bit Shift Register', v_cat_ic,
        'Nexperia', '74HC595N', 'DIP-16',
        'High-speed silicon-gate CMOS 8-stage serial-in / serial- or parallel-out shift register with 3-state output storage register.',
        'pcs', 70, 0, 15, 'Cabinet B / Shelf 1 / Bin IC-01', v_loc_b11,
        'https://assets.nexperia.com/documents/data-sheet/74HC_HCT595.pdf', true
    )
    ON CONFLICT (sku) DO NOTHING;

    -- =================================================================================
    -- 6. SEED COMPONENTS: SENSORS
    -- =================================================================================

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, manufacturer_part_number, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, datasheet_url, is_active
    ) VALUES
    (
        'SEN-BME280', 'BME280 Temp/Humidity/Pressure Sensor', v_cat_sen,
        'Bosch Sensortec', 'BME280', 'Breakout Module',
        'Precision environmental sensor measuring barometric pressure (±1 hPa), temperature (±0.5°C), and relative humidity (±3% RH) via I2C/SPI.',
        'pcs', 35, 0, 8, 'Cabinet B / Shelf 2 / Bin S-01', v_loc_b21,
        'https://www.bosch-sensortec.com/media/boschsensortec/downloads/datasheets/bst-bme280-ds002.pdf', true
    ),
    (
        'SEN-MPU6050', 'MPU-6050 6-Axis MotionTracking IMU', v_cat_sen,
        'TDK InvenSense', 'MPU-6050', 'Breakout Module',
        'Integrated 3-axis MEMS accelerometer (±16g) and 3-axis MEMS gyroscope (±2000°/sec) with Digital Motion Processor (DMP) over I2C.',
        'pcs', 40, 0, 8, 'Cabinet B / Shelf 2 / Bin S-01', v_loc_b21,
        'https://invensense.tdk.com/wp-content/uploads/2015/02/MPU-6000-Datasheet1.pdf', true
    ),
    (
        'SEN-HCSR04', 'HC-SR04 Ultrasonic Distance Sensor', v_cat_sen,
        'Cytron', 'HC-SR04', 'Transducer PCB Module',
        'Non-contact ultrasonic range finder providing 2cm to 400cm measurement range with 3mm precision. 40kHz transducer operation.',
        'pcs', 50, 0, 10, 'Cabinet B / Shelf 2 / Bin S-01', v_loc_b21,
        'https://www.sparkfun.com/datasheets/Sensors/Proximity/HC-SR04.pdf', true
    ),
    (
        'SEN-DS18B20', 'DS18B20 1-Wire Digital Thermometer', v_cat_sen,
        'Analog Devices', 'DS18B20+', 'TO-92',
        'Direct-to-digital 9-bit to 12-bit temperature sensor with unique 64-bit serial address. -55°C to +125°C operating range.',
        'pcs', 45, 0, 10, 'Cabinet B / Shelf 2 / Bin S-01', v_loc_b21,
        'https://www.analog.com/media/en/technical-documentation/data-sheets/DS18B20.pdf', true
    )
    ON CONFLICT (sku) DO NOTHING;

    -- =================================================================================
    -- 7. SEED COMPONENTS: DEVELOPMENT BOARDS
    -- =================================================================================

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, manufacturer_part_number, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, datasheet_url, is_active
    ) VALUES
    (
        'DEV-ESP32-WROOM', 'ESP32-DevKitC-32D Development Board', v_cat_dev,
        'Espressif Systems', 'ESP32-DevKitC-32D', 'Dev Board',
        'Dual-core Xtensa 32-bit LX6 MCU running up to 240MHz with 4MB SPI Flash, integrated 2.4GHz 802.11 b/g/n Wi-Fi and Bluetooth v4.2 BR/EDR/BLE.',
        'pcs', 30, 0, 5, 'Cabinet C / Shelf 1 / Bin D-01', v_loc_c11,
        'https://www.espressif.com/sites/default/files/documentation/esp32-wroom-32d_esp32-wroom-32u_datasheet_en.pdf', true
    ),
    (
        'DEV-ARD-UNO-R3', 'Arduino Uno Rev3 Prototyping Board', v_cat_dev,
        'Arduino', 'A000066', 'Dev Board',
        'ATmega328P-based microcontroller board with 14 digital input/output pins, 6 analog inputs, 16MHz crystal quartz, USB-B interface.',
        'pcs', 25, 0, 5, 'Cabinet C / Shelf 1 / Bin D-01', v_loc_c11,
        'https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf', true
    ),
    (
        'DEV-RPI-PICO-H', 'Raspberry Pi Pico H (Pre-soldered Headers)', v_cat_dev,
        'Raspberry Pi', 'SC0917', 'Dev Board',
        'Dual ARM Cortex-M0+ @ 133MHz with 264KB SRAM, 2MB on-board QSPI Flash, 3-pin SWD debug connector, and factory pre-soldered headers.',
        'pcs', 35, 0, 6, 'Cabinet C / Shelf 1 / Bin D-01', v_loc_c11,
        'https://datasheets.raspberrypi.com/pico/pico-datasheet.pdf', true
    ),
    (
        'DEV-STM32-F401', 'STM32F401 BlackPill Core Board', v_cat_dev,
        'WeAct Studio', 'STM32F401CCU6', 'Dev Board',
        'ARM Cortex-M4 32-bit RISC core with FPU @ 84MHz, 256KB Flash, 64KB RAM, USB-C interface, and 25MHz external crystal.',
        'pcs', 20, 0, 4, 'Cabinet C / Shelf 1 / Bin D-01', v_loc_c11,
        'https://www.st.com/resource/en/datasheet/stm32f401cc.pdf', true
    )
    ON CONFLICT (sku) DO NOTHING;

    -- =================================================================================
    -- 8. SEED COMPONENTS: CONNECTORS
    -- =================================================================================

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, manufacturer_part_number, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, datasheet_url, is_active
    ) VALUES
    (
        'CON-HDR-40PIN', '2.54mm Breakaway Male Pin Header 40P', v_cat_con,
        'Molex', '0022284400', 'Through-Hole 1x40',
        'Single row 40-position breakaway male header pins, 2.54mm (0.1 in) standard pitch, gold-plated contacts.',
        'pcs', 180, 0, 30, 'Cabinet C / Shelf 2 / Bin CN-01', v_loc_c21,
        'https://www.molex.com/pdm_docs/sd/022284020_sd.pdf', true
    ),
    (
        'CON-USBC-BRK', 'USB Type-C 16-Pin Receptacle Breakout', v_cat_con,
        'Adafruit', '5180', 'Breakout PCB',
        'USB-C downstream/upstream breakout with integrated 5.1k configuration channel pull-down resistors for USB 2.0 5V 1.5A power delivery.',
        'pcs', 75, 0, 15, 'Cabinet C / Shelf 2 / Bin CN-01', v_loc_c21,
        'https://cdn-learn.adafruit.com/downloads/pdf/usb-type-c-breakout-board.pdf', true
    ),
    (
        'CON-TERM-2PIN', '5.08mm 2-Position Screw Terminal Block', v_cat_con,
        'Phoenix Contact', '1729128', 'PCB Mount 2P',
        'PCB terminal block with screw connection and wire protector, 5.08mm pitch, rated up to 13.5A / 400V. Accepts 14-26 AWG wire.',
        'pcs', 120, 0, 20, 'Cabinet C / Shelf 2 / Bin CN-01', v_loc_c21,
        'https://www.phoenixcontact.com/en-us/products/pcb-terminal-block-mkdsn-15-2-508-1729128', true
    ),
    (
        'CON-JST-XH4', 'JST XH 2.5mm 4-Pin Shrouded Header', v_cat_con,
        'JST', 'B4B-XH-A(LF)(SN)', 'Through-Hole 1x4',
        '4-position wire-to-board disconnectable crimp-style connector header, 2.5mm pitch, 3A AC/DC rating, tin-plated copper alloy.',
        'pcs', 90, 0, 15, 'Cabinet C / Shelf 2 / Bin CN-01', v_loc_c21,
        'https://www.jst-mfg.com/product/pdf/eng/eXH.pdf', true
    )
    ON CONFLICT (sku) DO NOTHING;

    -- =================================================================================
    -- 9. SEED COMPONENTS: POWER COMPONENTS
    -- =================================================================================

    INSERT INTO public.components (
        sku, name, category_id, manufacturer, manufacturer_part_number, package_type,
        description, unit_of_measurement, quantity_on_hand, quantity_reserved, min_threshold,
        storage_location, storage_location_id, datasheet_url, is_active
    ) VALUES
    (
        'PWR-LM7805', 'LM7805 5V 1.5A Linear Voltage Regulator', v_cat_pwr,
        'STMicroelectronics', 'L7805CV', 'TO-220',
        'Positive 3-terminal fixed voltage regulator providing 5V output with internal current limiting, thermal shutdown, and safe-area protection.',
        'pcs', 85, 0, 15, 'Cabinet D / Shelf 1 / Bin P-01', v_loc_d11,
        'https://www.st.com/resource/en/datasheet/l78.pdf', true
    ),
    (
        'PWR-MP2307', 'Mini360 MP2307 3A Buck Step-Down Module', v_cat_pwr,
        'Monolithic Power Systems', 'Mini360', 'Module 17x11mm',
        'High-frequency synchronous rectified step-down switch mode converter module with input 4.75V-23V, output 1V-17V, up to 96% efficiency.',
        'pcs', 40, 0, 10, 'Cabinet D / Shelf 1 / Bin P-01', v_loc_d11,
        'https://www.monolithicpower.com/en/documentview/productdocument/index/version/2/document_type/Datasheet/lang/en/sku/MP2307DN/', true
    ),
    (
        'PWR-1N4007', '1N4007 1000V 1A Silicon Rectifier Diode', v_cat_pwr,
        'Vishay', '1N4007-E3/54', 'DO-41 Axial',
        'General-purpose 1A rectifier diode with 1000V maximum repetitive peak reverse voltage and 30A non-repetitive surge peak capability.',
        'pcs', 250, 0, 40, 'Cabinet D / Shelf 1 / Bin P-01', v_loc_d11,
        'https://www.vishay.com/docs/88503/1n4001.pdf', true
    ),
    (
        'PWR-IRFZ44N', 'IRFZ44N 55V 49A N-Channel Power MOSFET', v_cat_pwr,
        'Infineon', 'IRFZ44NPBF', 'TO-220AB',
        'Advanced HEXFET power MOSFET with extremely low on-resistance (17.5 mOhm max @ 10V), fast switching speed, and 175°C operating junction temperature.',
        'pcs', 60, 0, 12, 'Cabinet D / Shelf 1 / Bin P-01', v_loc_d11,
        'https://www.infineon.com/dgdl/Infineon-IRFZ44N-DataSheet-v01_01-EN.pdf?fileId=5546d462533600a4015355fb59b11be8', true
    )
    ON CONFLICT (sku) DO NOTHING;

END $$;
