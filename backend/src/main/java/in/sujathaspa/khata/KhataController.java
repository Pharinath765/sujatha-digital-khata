package in.sujathaspa.khata;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.time.DayOfWeek;
import java.util.*;
import jakarta.annotation.PostConstruct;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = {"http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"})
public class KhataController {
    private final JdbcTemplate db;
    public KhataController(JdbcTemplate db) { this.db = db; }

    @PostConstruct
    public void initializeTables() {
        // Soft deletion keeps the original row and payment history recoverable.
        try {
            db.execute("ALTER TABLE khata_entries ADD COLUMN deleted_at TIMESTAMP NULL");
        } catch (Exception ignored) { /* Column already exists. */ }
        db.execute("""
            CREATE TABLE IF NOT EXISTS khata_entry_audit (
                id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
                entry_id BIGINT NOT NULL,
                action_type VARCHAR(20) NOT NULL,
                details LONGTEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_audit_entry(entry_id)
            )
            """);
        db.execute("""
            CREATE TABLE IF NOT EXISTS khata_payments (
                id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
                entry_id BIGINT NOT NULL,
                amount DECIMAL(12,2) NOT NULL,
                payment_method VARCHAR(10) NOT NULL,
                payment_date DATE NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_payment_entry(entry_id),
                CONSTRAINT fk_khata_payment_entry
                    FOREIGN KEY (entry_id) REFERENCES khata_entries(id)
            )
            """);
        db.update("""
            INSERT INTO khata_payments (entry_id, amount, payment_method, payment_date)
            SELECT e.id, e.paid_amount, COALESCE(e.payment_method, 'CASH'), e.entry_date
            FROM khata_entries e
            WHERE e.`type` = 'INCOME' AND e.paid_amount > 0
              AND e.deleted_at IS NULL
              AND NOT EXISTS (SELECT 1 FROM khata_payments p WHERE p.entry_id = e.id)
            """);
    }

    private void audit(long id, String action, Object before, Object after) {
        db.update("INSERT INTO khata_entry_audit(entry_id, action_type, details) VALUES (?, ?, ?)",
            id, action, "BEFORE=" + String.valueOf(before) + "\nAFTER=" + String.valueOf(after));
    }

    @GetMapping("/health")
    public Map<String,Object> health() {
        return Map.of("status","ok","message","Sujatha Digital Khata backend is running");
    }

    @GetMapping("/entries")
    public List<Map<String,Object>> entries() {
        return db.queryForList("SELECT * FROM khata_entries WHERE deleted_at IS NULL ORDER BY entry_date DESC, id DESC");
    }

    @PostMapping("/entries")
    @Transactional
    public Map<String,Object> add(@RequestBody Map<String,Object> p) {
        String type = String.valueOf(p.getOrDefault("entryType","INCOME")).toUpperCase();
        if (!type.equals("INCOME") && !type.equals("EXPENSE"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Entry type must be INCOME or EXPENSE");
        BigDecimal amount = new BigDecimal(String.valueOf(p.get("amount")));
        BigDecimal paid = new BigDecimal(String.valueOf(p.getOrDefault("paidAmount",amount)));
        if (amount.signum() <= 0 || paid.signum() < 0 || paid.compareTo(amount) > 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Check amount and paid amount");
        if (type.equals("EXPENSE")) paid = amount;
        String method = String.valueOf(p.getOrDefault("paymentMethod","CASH")).toUpperCase();
        validateMethod(method);
        LocalDate date = LocalDate.parse(String.valueOf(p.getOrDefault("entryDate",LocalDate.now())));
        db.update("""
            INSERT INTO khata_entries (`type`,customer_name,service_name,category,amount,paid_amount,payment_method,notes,entry_date)
            VALUES (?,?,?,?,?,?,?,?,?)
            """,type,p.get("customerName"),p.get("serviceName"),p.get("category"),amount,paid,method,p.get("notes"),date);
        Long id = db.queryForObject("SELECT LAST_INSERT_ID()", Long.class);
        if (type.equals("INCOME") && paid.signum() > 0) {
            db.update("INSERT INTO khata_payments(entry_id,amount,payment_method,payment_date) VALUES (?,?,?,?)",id,paid,method,date);
        }
        return Map.of("success",true,"id",id);
    }

    @PutMapping("/entries/{entryId}")
    @Transactional
    public Map<String,Object> edit(@PathVariable long entryId, @RequestBody Map<String,Object> p) {
        Map<String,Object> old = findActive(entryId);
        BigDecimal amount = new BigDecimal(String.valueOf(p.get("amount")));
        BigDecimal paid = new BigDecimal(String.valueOf(old.get("paid_amount")));
        if (amount.signum() <= 0 || amount.compareTo(paid) < 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Bill amount cannot be less than the amount already received (" + paid + ")");
        LocalDate date = LocalDate.parse(String.valueOf(p.get("entryDate")));
        String method = String.valueOf(p.getOrDefault("paymentMethod",old.get("payment_method"))).toUpperCase();
        validateMethod(method);
        db.update("""
            UPDATE khata_entries SET customer_name=?, service_name=?, category=?, amount=?,
            payment_method=?, notes=?, entry_date=? WHERE id=? AND deleted_at IS NULL
            """,p.get("customerName"),p.get("serviceName"),p.get("category"),amount,method,p.get("notes"),date,entryId);
        Map<String,Object> updated = findActive(entryId);
        audit(entryId,"EDIT",old,updated);
        return Map.of("success",true);
    }

    @DeleteMapping("/entries/{entryId}")
    @Transactional
    public Map<String,Object> delete(@PathVariable long entryId) {
        Map<String,Object> old = findActive(entryId);
        db.update("UPDATE khata_entries SET deleted_at=CURRENT_TIMESTAMP WHERE id=? AND deleted_at IS NULL",entryId);
        audit(entryId,"DELETE",old,"Soft-deleted; payment history retained");
        return Map.of("success",true,"message","Entry deleted from active records; history retained");
    }

    private Map<String,Object> findActive(long id) {
        try {
            return db.queryForMap("SELECT * FROM khata_entries WHERE id=? AND deleted_at IS NULL",id);
        } catch (org.springframework.dao.EmptyResultDataAccessException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Transaction not found");
        }
    }
    private void validateMethod(String method) {
        if (!method.equals("CASH") && !method.equals("UPI"))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Payment method must be Cash or UPI");
    }

    @PostMapping("/entries/{entryId}/payments")
    @Transactional
    public Map<String,Object> receivePayment(@PathVariable long entryId,@RequestBody Map<String,Object> p) {
        Map<String,Object> entry;
        try {
            entry = db.queryForMap("SELECT id, `type`, amount, paid_amount FROM khata_entries WHERE id=? AND deleted_at IS NULL FOR UPDATE",entryId);
        } catch (org.springframework.dao.EmptyResultDataAccessException ex) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Bill not found");
        }
        if (!"INCOME".equalsIgnoreCase(String.valueOf(entry.get("type"))))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Payments can only be added to customer bills");
        BigDecimal bill = new BigDecimal(String.valueOf(entry.get("amount")));
        BigDecimal paid = new BigDecimal(String.valueOf(entry.get("paid_amount")));
        BigDecimal payment = new BigDecimal(String.valueOf(p.get("amount")));
        if (payment.signum() <= 0 || payment.compareTo(bill.subtract(paid)) > 0)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Payment exceeds pending amount");
        String method = String.valueOf(p.getOrDefault("paymentMethod","CASH")).toUpperCase();
        validateMethod(method);
        LocalDate date = LocalDate.parse(String.valueOf(p.getOrDefault("paymentDate",LocalDate.now())));
        db.update("INSERT INTO khata_payments(entry_id,amount,payment_method,payment_date) VALUES (?,?,?,?)",entryId,payment,method,date);
        BigDecimal newPaid = paid.add(payment);
        db.update("UPDATE khata_entries SET paid_amount=?,payment_method=? WHERE id=?",newPaid,method,entryId);
        return Map.of("success",true,"paidAmount",newPaid,"pendingAmount",bill.subtract(newPaid));
    }

    @GetMapping("/entries/{entryId}/payments")
    public List<Map<String,Object>> paymentHistory(@PathVariable long entryId) {
        return db.queryForList("SELECT id,entry_id,amount,payment_method,payment_date,created_at FROM khata_payments WHERE entry_id=? ORDER BY payment_date DESC,id DESC",entryId);
    }

    @GetMapping("/summary")
    public Map<String,Object> summary() {
        return db.queryForMap("""
            SELECT COALESCE(SUM(CASE WHEN `type`='INCOME' THEN amount ELSE 0 END),0) billed,
            COALESCE(SUM(CASE WHEN `type`='INCOME' THEN paid_amount ELSE 0 END),0) received,
            COALESCE(SUM(CASE WHEN `type`='INCOME' THEN amount-paid_amount ELSE 0 END),0) pending,
            COALESCE(SUM(CASE WHEN `type`='EXPENSE' THEN amount ELSE 0 END),0) expenses
            FROM khata_entries WHERE deleted_at IS NULL
            """);
    }

    @GetMapping("/analytics")
    public Map<String,Object> analytics() {
        LocalDate today = LocalDate.now();
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate monthStart = today.withDayOfMonth(1);
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("visitsToday", scalar("SELECT COUNT(*) FROM khata_entries WHERE `type`='INCOME' AND customer_name IS NOT NULL AND TRIM(customer_name)<>'' AND entry_date=? AND deleted_at IS NULL",today));
        result.put("visitsWeek", scalar("SELECT COUNT(*) FROM khata_entries WHERE `type`='INCOME' AND customer_name IS NOT NULL AND TRIM(customer_name)<>'' AND entry_date BETWEEN ? AND ? AND deleted_at IS NULL",weekStart,today));
        result.put("visitsMonth", scalar("SELECT COUNT(*) FROM khata_entries WHERE `type`='INCOME' AND customer_name IS NOT NULL AND TRIM(customer_name)<>'' AND entry_date BETWEEN ? AND ? AND deleted_at IS NULL",monthStart,today));
        result.put("uniqueCustomersToday", scalar("SELECT COUNT(DISTINCT LOWER(TRIM(customer_name))) FROM khata_entries WHERE `type`='INCOME' AND customer_name IS NOT NULL AND entry_date=? AND deleted_at IS NULL",today));
        result.put("receivedToday", paymentSum(today,today));
        result.put("receivedWeek", paymentSum(weekStart,today));
        result.put("receivedMonth", paymentSum(monthStart,today));
        result.put("expensesToday", scalar("SELECT COALESCE(SUM(amount),0) FROM khata_entries WHERE `type`='EXPENSE' AND entry_date=? AND deleted_at IS NULL",today));
        result.put("expensesWeek", scalar("SELECT COALESCE(SUM(amount),0) FROM khata_entries WHERE `type`='EXPENSE' AND entry_date BETWEEN ? AND ? AND deleted_at IS NULL",weekStart,today));
        result.put("expensesMonth", scalar("SELECT COALESCE(SUM(amount),0) FROM khata_entries WHERE `type`='EXPENSE' AND entry_date BETWEEN ? AND ? AND deleted_at IS NULL",monthStart,today));
        result.put("weekdayVisits",db.queryForList("""
            SELECT DAYOFWEEK(entry_date) weekday, COUNT(*) visits
            FROM khata_entries WHERE `type`='INCOME' AND customer_name IS NOT NULL
            AND TRIM(customer_name)<>'' AND deleted_at IS NULL
            GROUP BY DAYOFWEEK(entry_date) ORDER BY weekday
            """));
        return result;
    }
    private Object scalar(String sql,Object... args) { return db.queryForObject(sql,Object.class,args); }
    private Object paymentSum(LocalDate from,LocalDate to) {
        return db.queryForObject("""
            SELECT COALESCE(SUM(p.amount),0) FROM khata_payments p
            JOIN khata_entries e ON e.id=p.entry_id
            WHERE e.deleted_at IS NULL AND p.payment_date BETWEEN ? AND ?
            """,Object.class,from,to);
    }
}
