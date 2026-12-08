package com.opspulse.repo;

import com.opspulse.model.Incident;
import com.opspulse.model.Status;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IncidentRepository extends JpaRepository<Incident, Long> {

    // Fetch-join the timeline to avoid N+1 queries when mapping to DTOs.
    @EntityGraph(attributePaths = "timeline")
    List<Incident> findAllByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = "timeline")
    Optional<Incident> findWithTimelineById(Long id);

    List<Incident> findByStatus(Status status);
}
