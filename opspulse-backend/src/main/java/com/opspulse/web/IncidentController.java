package com.opspulse.web;

import com.opspulse.dto.Dto.*;
import com.opspulse.model.Severity;
import com.opspulse.model.Status;
import com.opspulse.service.IncidentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class IncidentController {

    private final IncidentService service;

    public IncidentController(IncidentService service) {
        this.service = service;
    }

    @GetMapping("/incidents")
    public List<IncidentView> list(@RequestParam(required = false) Status status,
                                   @RequestParam(required = false) Severity severity,
                                   @RequestParam(required = false) String service,
                                   @RequestParam(required = false) String q) {
        return this.service.list(status, severity, service, q);
    }

    @GetMapping("/incidents/{id}")
    public IncidentView get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping("/incidents")
    public ResponseEntity<IncidentView> create(@Valid @RequestBody CreateIncident req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(req));
    }

    @PostMapping("/incidents/{id}/status")
    public IncidentView changeStatus(@PathVariable Long id, @Valid @RequestBody ChangeStatus req) {
        return service.changeStatus(id, req);
    }

    @PostMapping("/incidents/{id}/comments")
    public IncidentView comment(@PathVariable Long id, @Valid @RequestBody AddComment req) {
        return service.comment(id, req);
    }

    @PutMapping("/incidents/{id}/assignee")
    public IncidentView assign(@PathVariable Long id, @Valid @RequestBody Assign req) {
        return service.assign(id, req);
    }

    @GetMapping("/stats")
    public Stats stats() {
        return service.stats();
    }

    @GetMapping("/services")
    public List<String> services() {
        return IncidentService.KNOWN_SERVICES;
    }
}
