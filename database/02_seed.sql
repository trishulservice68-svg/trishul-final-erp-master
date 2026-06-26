-- ============================================================
-- TRISHUL SECURITY ERP - SEED DATA
-- ============================================================

-- Insert 7 Companies
INSERT INTO companies (name, company_type, gst_number, pan_number, address, city, state, pincode, phone, email, status) VALUES
('Amit Singh', 'gst', '09ABCDE1234F1Z5', 'ABCDE1234F', 'Sector 62, Noida', 'Noida', 'Uttar Pradesh', '201309', '9999000001', 'amit@trishulsecurity.in', 'active'),
('Prashant Singh', 'gst', '09FGHIJ5678G2Z6', 'FGHIJ5678G', 'Sector 18, Noida', 'Noida', 'Uttar Pradesh', '201301', '9999000002', 'prashant@trishulsecurity.in', 'active'),
('Deeksha', 'non_gst', NULL, 'KLMNO9012H', 'Greater Noida West', 'Greater Noida', 'Uttar Pradesh', '201310', '9999000003', 'deeksha@trishulsecurity.in', 'active'),
('Lokesh', 'non_gst', NULL, 'PQRST3456I', 'Indirapuram, Ghaziabad', 'Ghaziabad', 'Uttar Pradesh', '201014', '9999000004', 'lokesh@trishulsecurity.in', 'active'),
('DK Dubey', 'non_gst', NULL, 'UVWXY7890J', 'Vaishali, Ghaziabad', 'Ghaziabad', 'Uttar Pradesh', '201012', '9999000005', 'dkdubey@trishulsecurity.in', 'active'),
('Vikrant', 'non_gst', NULL, 'ZABCD2345K', 'Crossings Republik', 'Ghaziabad', 'Uttar Pradesh', '201016', '9999000006', 'vikrant@trishulsecurity.in', 'active'),
('Nisha', 'non_gst', NULL, 'EFGHI6789L', 'Raj Nagar Extension', 'Ghaziabad', 'Uttar Pradesh', '201017', '9999000007', 'nisha@trishulsecurity.in', 'active');
