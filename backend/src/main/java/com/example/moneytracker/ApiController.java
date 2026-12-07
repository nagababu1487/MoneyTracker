package com.example.moneytracker;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@CrossOrigin(origins = "*")
@RestController
@RequestMapping("/api")
public class ApiController {
    private final JdbcTemplate db;
    private final PasswordEncoder encoder;

    public ApiController(JdbcTemplate db, PasswordEncoder encoder) {
        this.db = db;
        this.encoder = encoder;
    }
    
    @GetMapping("/home")
    public String home() {
        return "MoneyTracker Backend is Running Successfully!";
    }

    @PostMapping("/auth/register")
    public Map<String, Object> register(@RequestBody Credentials input) {
        String username = cleanUsername(input.username());
        if (input.password() == null || input.password().length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must contain at least 8 characters");
        }
        Integer count = db.queryForObject("select count(*) from app_users where username=?", Integer.class, username);
        if (count != null && count > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already exists");
        }
        Long id = db.queryForObject(
            "insert into app_users(username,password_hash) values (?,?) returning id",
            Long.class, username, encoder.encode(input.password())
        );
        return createSession(id, username);
    }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@RequestBody Credentials input) {
        String username = cleanUsername(input.username());
        List<UserRow> users = db.query(
            "select id, username, password_hash from app_users where username=?",
            (rs, row) -> new UserRow(rs.getLong("id"), rs.getString("username"), rs.getString("password_hash")),
            username
        );
        if (users.isEmpty() || input.password() == null ||
            !encoder.matches(input.password(), users.get(0).passwordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect username or password");
        }
        return createSession(users.get(0).id(), users.get(0).username());
    }

    @GetMapping("/account")
    public Map<String, Object> account(@RequestHeader("Authorization") String auth) {
        long userId = userId(auth);
        BigDecimal total = db.queryForObject(
            "select coalesce(sum(case when transaction_type='ADD' then amount else -amount end),0) from money_transactions where user_id=?",
            BigDecimal.class, userId
        );
        return Map.of("total", total == null ? BigDecimal.ZERO : total);
    }

    @GetMapping("/transactions")
    public List<Map<String, Object>> transactions(@RequestHeader("Authorization") String auth) {
        long userId = userId(auth);
        return db.query(
            "select id, transaction_type as type, amount, coalesce(note,'') as note, created_at as \"createdAt\" from money_transactions where user_id=? order by created_at desc limit 100",
            (rs, row) -> transactionMap(rs), userId
        );
    }

    @PostMapping("/transactions")
    public Map<String, Object> addTransaction(@RequestHeader("Authorization") String auth,
                                               @RequestBody TransactionInput input) {
        long userId = userId(auth);
        if (input.amount() == null || input.amount().compareTo(BigDecimal.ZERO) <= 0 ||
            input.amount().scale() > 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid amount with up to 2 decimal places");
        }
        if (!"ADD".equals(input.type()) && !"DEDUCT".equals(input.type())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid transaction type");
        }
        if ("DEDUCT".equals(input.type())) {
            BigDecimal balance = db.queryForObject(
                "select coalesce(sum(case when transaction_type='ADD' then amount else -amount end),0) from money_transactions where user_id=?",
                BigDecimal.class, userId
            );
            if (balance == null || balance.compareTo(input.amount()) < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Deduction is greater than the available balance");
            }
        }
        Long id = db.queryForObject(
            "insert into money_transactions(user_id,transaction_type,amount,note) values (?,?,?,?) returning id",
            Long.class, userId, input.type(), input.amount(), safeNote(input.note())
        );
        return Map.of("id", id, "message", "Transaction saved");
    }

    private Map<String, Object> createSession(Long id, String username) {
        String token = UUID.randomUUID().toString() + UUID.randomUUID();
        db.update("update app_users set password_hash=password_hash where id=?", id);
        db.update("create table if not exists app_sessions (token varchar(80) primary key, user_id bigint not null references app_users(id) on delete cascade, created_at timestamptz default now())");
        db.update("insert into app_sessions(token,user_id) values (?,?)", token, id);
        return Map.of("token", token, "username", username);
    }

    private long userId(String header) {
        if (header == null || !header.startsWith("Bearer ")) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in");
        }
        List<Long> ids = db.query("select user_id from app_sessions where token=?",
            (rs, row) -> rs.getLong(1), header.substring(7).trim());
        if (ids.isEmpty()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session expired. Please log in again");
        return ids.get(0);
    }

    private String cleanUsername(String value) {
        if (value == null || !value.trim().matches("[A-Za-z0-9_.-]{3,50}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Username must be 3-50 letters, numbers, dot, dash or underscore");
        }
        return value.trim().toLowerCase();
    }

    private String safeNote(String note) {
        if (note == null) return null;
        return note.length() > 200 ? note.substring(0, 200) : note.trim();
    }

    private Map<String, Object> transactionMap(ResultSet rs) throws SQLException {
        return Map.of("id", rs.getLong("id"), "type", rs.getString("type"),
            "amount", rs.getBigDecimal("amount"), "note", rs.getString("note"),
            "createdAt", rs.getTimestamp("createdAt").toInstant().toString());
    }

    public record Credentials(String username, String password) {}
    public record TransactionInput(String type, BigDecimal amount, String note) {}
    public record UserRow(long id, String username, String passwordHash) {}
}
