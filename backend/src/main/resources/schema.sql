CREATE TABLE IF NOT EXISTS khata_entries (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    `type` VARCHAR(12) NOT NULL,
    customer_name VARCHAR(120),
    service_name VARCHAR(120),
    category VARCHAR(80),
    amount DECIMAL(12,2) NOT NULL,
    paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    payment_method VARCHAR(10) NOT NULL,
    notes VARCHAR(1000),
    entry_date DATE NOT NULL,
    created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL,
    INDEX idx_entry_date(entry_date),
    INDEX idx_customer(customer_name)
);

CREATE TABLE IF NOT EXISTS khata_payments (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    entry_id BIGINT NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    payment_method VARCHAR(10) NOT NULL,
    payment_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_payment_entry(entry_id),
    CONSTRAINT fk_khata_payment_entry FOREIGN KEY (entry_id) REFERENCES khata_entries(id)
);


-- Audit trail for transaction edits and soft deletions.
CREATE TABLE IF NOT EXISTS khata_entry_audit (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    entry_id BIGINT NOT NULL,
    action_type VARCHAR(20) NOT NULL,
    details LONGTEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_entry(entry_id)
);
