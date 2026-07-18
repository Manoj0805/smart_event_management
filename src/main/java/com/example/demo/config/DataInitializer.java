package com.example.demo.config;

import com.example.demo.model.Attendee;
import com.example.demo.model.Feedback;
import com.example.demo.model.Session;
import com.example.demo.model.User;
import com.example.demo.repository.AttendeeRepository;
import com.example.demo.repository.FeedbackRepository;
import com.example.demo.repository.SessionRepository;
import com.example.demo.repository.UserRepository;
import java.util.Arrays;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements CommandLineRunner {

    @Autowired
    private SessionRepository sessionRepository;

    @Autowired
    private AttendeeRepository attendeeRepository;

    @Autowired
    private FeedbackRepository feedbackRepository;

    @Autowired
    private UserRepository userRepository;

    @Override
    public void run(String... args) throws Exception {
        // 1. Seed Sessions if empty
        if (sessionRepository.count() == 0) {
            Session s1 = new Session("Dr. Aris Thorne", "Cognitive Lab LLC", "AI Ethics Researcher", 
                "Unleashing the Cognitive Web", "An exploration of cognitive neural networks and multi-agent systems shaping artificial general intelligence.", 
                "09:30 AM", "10:15 AM", "Tech & Society", "Auditorium A", "Scheduled");

            Session s2 = new Session("Elena Rostova", "Global Design Consortium", "Principal Architect", 
                "Reframing Humanity: Art in Silicon Age", "Understanding technology as a canvas and co-creator. A dive into AI aesthetics and human emotional resonance.", 
                "10:30 AM", "11:15 AM", "Design & Arts", "Auditorium A", "Scheduled");

            Session s3 = new Session("Marcus Chen", "Eco-Habitats Foundation", "Urban Ecologist", 
                "Sustainable Urban Infrastructure", "How megacities of the future can leverage biomimicry and smart grids to return energy back to local biomes.", 
                "11:30 AM", "12:15 PM", "Social Leadership", "Auditorium B", "Scheduled");

            Session s4 = new Session("Sarah Jenkins", "Helix Finance Group", "Managing Partner", 
                "Sovereignty & Trust in Web3 Economies", "De-risking decentralized finance and designing regulatory frameworks that protect consumer interest.", 
                "01:30 PM", "02:15 PM", "Business Innovation", "Auditorium A", "Scheduled");

            Session s5 = new Session("Kenji Sato", "Interaction Labs", "Lead Interaction Designer", 
                "Designing the Invisible: Micro-UI Transitions", "Sensing ambient interactions and crafting subtle animations that double user engagement without interface bloat.", 
                "02:30 PM", "03:15 PM", "Design & Arts", "Seminar Hall 1", "Scheduled");

            sessionRepository.saveAll(Arrays.asList(s1, s2, s3, s4, s5));
            System.out.println("--- Seeded 5 Speaker Sessions successfully ---");
        }

        // 2. Seed Attendees if empty
        if (attendeeRepository.count() == 0) {
            java.util.List<Attendee> batch = new java.util.ArrayList<>();
            
            // Seed a few detailed key attendees manually (all start unchecked/pending)
            Attendee a1 = new Attendee("Aravind Kumar", "aravind.k@gmail.com", "VIP", false, null, "TEDX-VIP-ARAVIN-4821");
            Attendee a2 = new Attendee("Brittney Miller", "brittney.m@yahoo.com", "General", false, null, "TEDX-GENERAL-BRITTN-9281");
            Attendee a3 = new Attendee("Chandra Sekhar", "chandra.s@gcem.edu.in", "Student", false, null, "TEDX-STUDENT-CHANDR-1092");
            Attendee a4 = new Attendee("David Vance", "david.vance@techcorp.com", "VIP", false, null, "TEDX-VIP-DAVIDV-3482");
            Attendee a5 = new Attendee("Faizal Khan", "faizal.khan@gcem.edu.in", "Student", false, null, "TEDX-STUDENT-FAIZAL-5678");
            
            batch.addAll(Arrays.asList(a1, a2, a3, a4, a5));

            // Dynamically generate remaining 85 attendees to reach 90 registrations (all unchecked/pending)
            java.util.List<String> firstNames = Arrays.asList("Suresh", "Ramesh", "Deepak", "Anjali", "Priyanka", "Vikram", "Sneha", "Karan", "Rohit", "Neha");
            java.util.List<String> lastNames = Arrays.asList("Sharma", "Verma", "Patel", "Nair", "Iyer", "Joshi", "Gupta", "Rao", "Reddy", "Singh");
            java.util.List<String> ticketTypes = Arrays.asList("General", "VIP", "Student");
            java.util.Random rand = new java.util.Random();
            
            for (int i = 6; i <= 90; i++) {
                String fn = firstNames.get(rand.nextInt(firstNames.size()));
                String ln = lastNames.get(rand.nextInt(lastNames.size()));
                String name = fn + " " + ln + " " + i;
                String email = fn.toLowerCase() + "." + ln.toLowerCase() + i + "@example.com";
                String ticket = ticketTypes.get(rand.nextInt(ticketTypes.size()));
                
                boolean checkin = false;
                String checkinTime = null;
                
                String token = "TEDX-" + ticket.toUpperCase() + "-" + fn.substring(0, Math.min(fn.length(), 4)).toUpperCase() + "-" + (1000 + i);
                batch.add(new Attendee(name, email, ticket, checkin, checkinTime, token));
            }

            attendeeRepository.saveAll(batch);
            System.out.println("--- Seeded 90 Attendees (5 detailed + 85 dynamic ones) ---");
        }

        // 3. Seed Feedback if empty
        if (feedbackRepository.count() == 0) {
            Feedback f1 = new Feedback(1L, "Unleashing the Cognitive Web", 5, "Remarkable insights into multi-agent design! Best session so far.", "10:20 AM");
            Feedback f2 = new Feedback(1L, "Unleashing the Cognitive Web", 4, "A bit fast-paced but very rich content.", "10:22 AM");
            Feedback f3 = new Feedback(1L, "Unleashing the Cognitive Web", 5, "Thought-provoking questions raised during Q&A.", "10:25 AM");
            
            Feedback f4 = new Feedback(2L, "Reframing Humanity: Art in Silicon Age", 5, "Spectacular slides and philosophical rigor. Loved it!", "11:20 AM");
            Feedback f5 = new Feedback(2L, "Reframing Humanity: Art in Silicon Age", 3, "Beautiful visuals but wanted more concrete engineering details.", "11:25 AM");

            feedbackRepository.saveAll(Arrays.asList(f1, f2, f3, f4, f5));
            System.out.println("--- Seeded 5 Feedbacks ---");
        }

        // 4. Seed Default Users if empty
        if (userRepository.count() == 0) {
            userRepository.save(new User("admin", "password123", "ADMIN"));
            userRepository.save(new User("organizer", "tedx2026", "ORGANIZER"));
            System.out.println("--- Seeded Default Users ---");
        }
    }
}
