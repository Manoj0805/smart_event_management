package com.example.demo.repository;

import com.example.demo.model.Attendee;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface AttendeeRepository extends JpaRepository<Attendee, Long> {
    Optional<Attendee> findByQrToken(String qrToken);

    @Query("SELECT COUNT(a) FROM Attendee a WHERE a.checkedIn = :checkedIn")
    long countByCheckedIn(@Param("checkedIn") boolean checkedIn);
}
