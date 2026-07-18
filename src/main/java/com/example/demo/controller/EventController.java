package com.example.demo.controller;

import com.example.demo.model.Session;
import com.example.demo.repository.SessionRepository;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sessions")
@CrossOrigin(origins = "*")
public class EventController {

    @Autowired
    private SessionRepository sessionRepository;

    @GetMapping
    public List<Session> getAllSessions() {
        return sessionRepository.findAll();
    }

    @PostMapping
    public Session createSession(@RequestBody Session session) {
        if (session.getStatus() == null || session.getStatus().isEmpty()) {
            session.setStatus("Scheduled");
        }
        return sessionRepository.save(session);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Session> updateSession(@PathVariable Long id, @RequestBody Session sessionDetails) {
        return sessionRepository.findById(id).map(session -> {
            session.setSpeakerName(sessionDetails.getSpeakerName());
            session.setSpeakerCompany(sessionDetails.getSpeakerCompany());
            session.setSpeakerTitle(sessionDetails.getSpeakerTitle());
            session.setTitle(sessionDetails.getTitle());
            session.setDescription(sessionDetails.getDescription());
            session.setStartTime(sessionDetails.getStartTime());
            session.setEndTime(sessionDetails.getEndTime());
            session.setTrack(sessionDetails.getTrack());
            session.setRoom(sessionDetails.getRoom());
            session.setStatus(sessionDetails.getStatus());
            Session updatedSession = sessionRepository.save(session);
            return ResponseEntity.ok(updatedSession);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteSession(@PathVariable Long id) {
        return sessionRepository.findById(id).map(session -> {
            sessionRepository.delete(session);
            return ResponseEntity.ok().<Void>build();
        }).orElse(ResponseEntity.notFound().build());
    }
}
