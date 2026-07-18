package com.example.demo.controller;

import com.example.demo.model.Attendee;
import com.example.demo.repository.AttendeeRepository;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/attendees")
@CrossOrigin(origins = "*")
public class AttendeeController {

    @Autowired
    private AttendeeRepository attendeeRepository;

    @GetMapping
    public List<Attendee> getAllAttendees() {
        return attendeeRepository.findAll();
    }

    @PostMapping
    public Attendee registerAttendee(@RequestBody Attendee attendee) {
        if (attendee.getQrToken() == null || attendee.getQrToken().isEmpty()) {
            String cleanName = attendee.getFullName().replaceAll("\\s+", "").toUpperCase();
            if (cleanName.length() > 6) {
                cleanName = cleanName.substring(0, 6);
            }
            attendee.setQrToken("TEDX-" + attendee.getTicketType().toUpperCase() + "-" + cleanName + "-" + (new Random().nextInt(9000) + 1000));
        }
        attendee.setCheckedIn(false);
        attendee.setCheckedInTime(null);
        return attendeeRepository.save(attendee);
    }

    @PostMapping("/checkin/{qrToken}")
    public ResponseEntity<?> checkInAttendee(@PathVariable String qrToken) {
        Optional<Attendee> opt = attendeeRepository.findByQrToken(qrToken);
        if (opt.isPresent()) {
            Attendee attendee = opt.get();
            if (attendee.isCheckedIn()) {
                Map<String, Object> errorResponse = new HashMap<>();
                errorResponse.put("status", "already_checked_in");
                errorResponse.put("message", "Attendee " + attendee.getFullName() + " was already checked in at " + attendee.getCheckedInTime());
                errorResponse.put("attendee", attendee);
                return ResponseEntity.badRequest().body(errorResponse);
            }
            attendee.setCheckedIn(true);
            DateTimeFormatter formatter = DateTimeFormatter.ofPattern("hh:mm a");
            attendee.setCheckedInTime(LocalDateTime.now().format(formatter));
            Attendee saved = attendeeRepository.save(attendee);
            
            Map<String, Object> successResponse = new HashMap<>();
            successResponse.put("status", "success");
            successResponse.put("message", "Checked in " + attendee.getFullName() + " successfully!");
            successResponse.put("attendee", saved);
            return ResponseEntity.ok(successResponse);
        } else {
            Map<String, Object> errorResponse = new HashMap<>();
            errorResponse.put("status", "not_found");
            errorResponse.put("message", "Invalid QR code token. Record not found.");
            return ResponseEntity.status(404).body(errorResponse);
        }
    }

    @GetMapping("/stats")
    public Map<String, Object> getAttendeeStats() {
        List<Attendee> all = attendeeRepository.findAll();
        long total = all.size();
        long checkedIn = all.stream().filter(Attendee::isCheckedIn).count();
        
        long vipCount = all.stream().filter(a -> "VIP".equalsIgnoreCase(a.getTicketType())).count();
        long genCount = all.stream().filter(a -> "General".equalsIgnoreCase(a.getTicketType())).count();
        long studCount = all.stream().filter(a -> "Student".equalsIgnoreCase(a.getTicketType())).count();
        
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalRegistrations", total);
        stats.put("checkedInCount", checkedIn);
        stats.put("pendingCount", total - checkedIn);
        
        Map<String, Long> types = new HashMap<>();
        types.put("VIP", vipCount);
        types.put("General", genCount);
        types.put("Student", studCount);
        stats.put("ticketTypes", types);
        
        return stats;
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteAttendee(@PathVariable Long id) {
        if (attendeeRepository.existsById(id)) {
            attendeeRepository.deleteById(id);
            Map<String, Object> response = new HashMap<>();
            response.put("status", "success");
            response.put("message", "Attendee deleted successfully");
            return ResponseEntity.ok(response);
        } else {
            Map<String, Object> response = new HashMap<>();
            response.put("status", "not_found");
            response.put("message", "Attendee record not found");
            return ResponseEntity.status(404).body(response);
        }
    }
}
