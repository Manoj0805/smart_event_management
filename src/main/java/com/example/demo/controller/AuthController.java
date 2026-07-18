package com.example.demo.controller;

import com.example.demo.model.User;
import com.example.demo.repository.UserRepository;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "*")
public class AuthController {

    @Autowired
    private UserRepository userRepository;

    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody User user) {
        if (userRepository.findByUsername(user.getUsername()).isPresent()) {
            Map<String, Object> err = new HashMap<>();
            err.put("status", "error");
            err.put("message", "Username is already taken.");
            return ResponseEntity.badRequest().body(err);
        }
        
        if (user.getRole() == null || user.getRole().isEmpty()) {
            user.setRole("ORGANIZER");
        }
        
        User saved = userRepository.save(user);
        Map<String, Object> success = new HashMap<>();
        success.put("status", "success");
        success.put("message", "Registration successful! You can now log in.");
        success.put("user", saved);
        return ResponseEntity.ok(success);
    }

    @PostMapping("/login")
    public ResponseEntity<?> loginUser(@RequestBody User loginRequest) {
        Optional<User> userOpt = userRepository.findByUsername(loginRequest.getUsername());
        
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            // In a production setup we would use password encoders (e.g. BCrypt)
            if (user.getPassword().equals(loginRequest.getPassword())) {
                Map<String, Object> success = new HashMap<>();
                success.put("status", "success");
                success.put("message", "Login successful!");
                success.put("username", user.getUsername());
                success.put("role", user.getRole());
                return ResponseEntity.ok(success);
            }
        }
        
        Map<String, Object> err = new HashMap<>();
        err.put("status", "error");
        err.put("message", "Invalid username or password credentials.");
        return ResponseEntity.status(401).body(err);
    }
}
