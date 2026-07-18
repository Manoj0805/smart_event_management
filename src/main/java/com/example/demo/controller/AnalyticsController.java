package com.example.demo.controller;

import com.example.demo.model.Feedback;
import com.example.demo.repository.AttendeeRepository;
import com.example.demo.repository.FeedbackRepository;
import com.example.demo.repository.SessionRepository;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/analytics")
@CrossOrigin(origins = "*")
public class AnalyticsController {

    @Autowired
    private SessionRepository sessionRepository;

    @Autowired
    private AttendeeRepository attendeeRepository;

    @Autowired
    private FeedbackRepository feedbackRepository;

    // Persistent in-memory poll stats for interactive dashboard polling
    private static final Map<String, Integer> pollVotes = new ConcurrentHashMap<>();
    private static String pollQuestion = "Which session track are you most excited about?";
    
    static {
        pollVotes.put("Tech & Society", 48);
        pollVotes.put("Design & Arts", 35);
        pollVotes.put("Social Leadership", 29);
        pollVotes.put("Business Innovation", 22);
    }

    @GetMapping("/dashboard")
    public Map<String, Object> getDashboardStats() {
        Map<String, Object> dashboard = new HashMap<>();
        
        long totalSessions = sessionRepository.count();
        long ongoing = sessionRepository.findAll().stream().filter(s -> "Ongoing".equalsIgnoreCase(s.getStatus())).count();
        long completed = sessionRepository.findAll().stream().filter(s -> "Completed".equalsIgnoreCase(s.getStatus())).count();
        
        List<Feedback> feedbacks = feedbackRepository.findAll();
        double avgRating = feedbacks.stream()
                .mapToInt(Feedback::getRating)
                .average()
                .orElse(0.0);
        
        // Format to 1 decimal place
        avgRating = Math.round(avgRating * 10.0) / 10.0;
        
        long totalAttendees = attendeeRepository.count();
        long checkedIn = attendeeRepository.findAll().stream().filter(a -> a.isCheckedIn()).count();
        double checkInRate = totalAttendees > 0 ? ((double) checkedIn / totalAttendees) * 100.0 : 0.0;
        checkInRate = Math.round(checkInRate * 10.0) / 10.0;

        dashboard.put("totalSessions", totalSessions);
        dashboard.put("ongoingSessions", ongoing);
        dashboard.put("completedSessions", completed);
        dashboard.put("feedbackCount", feedbacks.size());
        dashboard.put("averageFeedbackRating", avgRating);
        dashboard.put("attendanceRate", checkInRate);
        dashboard.put("checkedInCount", checkedIn);
        dashboard.put("totalAttendeesCount", totalAttendees);
        
        return dashboard;
    }

    @GetMapping("/feedback")
    public List<Feedback> getAllFeedback() {
        return feedbackRepository.findAll();
    }

    @PostMapping("/feedback")
    public Feedback submitFeedback(@RequestBody Feedback feedback) {
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("hh:mm a");
        feedback.setTimestamp(LocalDateTime.now().format(formatter));
        
        // Try to lookup session title if only ID is provided
        if ((feedback.getSessionTitle() == null || feedback.getSessionTitle().isEmpty()) && feedback.getSessionId() != null) {
            sessionRepository.findById(feedback.getSessionId()).ifPresent(s -> {
                feedback.setSessionTitle(s.getTitle());
            });
        }
        
        return feedbackRepository.save(feedback);
    }

    @GetMapping("/polls")
    public Map<String, Object> getPolls() {
        Map<String, Object> response = new HashMap<>();
        response.put("question", pollQuestion);
        response.put("votes", pollVotes);
        return response;
    }

    @PostMapping("/polls")
    public ResponseEntity<?> createNewPoll(@RequestBody Map<String, Object> request) {
        String question = (String) request.get("question");
        List<String> options = (List<String>) request.get("options");
        if (question == null || question.trim().isEmpty() || options == null || options.isEmpty()) {
            return ResponseEntity.badRequest().body("Question and options are required");
        }
        
        synchronized (pollVotes) {
            pollQuestion = question.trim();
            pollVotes.clear();
            for (String opt : options) {
                if (opt != null && !opt.trim().isEmpty()) {
                    pollVotes.put(opt.trim(), 0);
                }
            }
        }
        
        Map<String, Object> response = new HashMap<>();
        response.put("status", "success");
        response.put("question", pollQuestion);
        response.put("votes", pollVotes);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/polls/vote")
    public ResponseEntity<?> voteOnPoll(@RequestParam String option) {
        if (pollVotes.containsKey(option)) {
            pollVotes.put(option, pollVotes.get(option) + 1);
            Map<String, Object> response = new HashMap<>();
            response.put("success", true);
            response.put("votes", pollVotes);
            return ResponseEntity.ok(response);
        } else {
            return ResponseEntity.badRequest().body("Invalid poll option choice");
        }
    }
}
