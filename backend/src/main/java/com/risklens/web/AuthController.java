package com.risklens.web;

import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import com.risklens.dto.ApiDtos.AuthUserDto;
import com.risklens.dto.ApiDtos.LoginRequest;
import com.risklens.dto.ApiDtos.RegisterRequest;
import com.risklens.repo.OrganizationRepository;
import com.risklens.repo.UserRepository;
import com.risklens.service.CurrentUserService;
import com.risklens.service.EngineerEmail;
import org.springframework.security.authentication.BadCredentialsException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final CurrentUserService currentUserService;
    private final JdbcTemplate jdbcTemplate;

    public AuthController(
            AuthenticationManager authenticationManager,
            UserRepository userRepository,
            OrganizationRepository organizationRepository,
            PasswordEncoder passwordEncoder,
            CurrentUserService currentUserService,
            JdbcTemplate jdbcTemplate
    ) {
        this.authenticationManager = authenticationManager;
        this.userRepository = userRepository;
        this.organizationRepository = organizationRepository;
        this.passwordEncoder = passwordEncoder;
        this.currentUserService = currentUserService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/csrf")
    public Map<String, String> csrf(CsrfToken token) {
        return Map.of("token", token.getToken(), "headerName", token.getHeaderName());
    }

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public AuthUserDto me() {
        UserEntity user = currentUserService.requireCurrentUser();
        return toDto(user);
    }

    @PostMapping("/login")
    public AuthUserDto login(
            @Valid @RequestBody LoginRequest req,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(req.email().trim().toLowerCase(Locale.ROOT), req.password())
        );

        if (req.role() != null && auth.getAuthorities().stream().noneMatch(
                authority -> authority.getAuthority().equals("ROLE_" + req.role().toUpperCase(Locale.ROOT)))) {
            throw new BadCredentialsException("Incorrect role");
        }

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);

        HttpSession existing = request.getSession(false);
        if (existing != null) {
            request.changeSessionId();
        }
        HttpSession session = request.getSession(true);
        session.setMaxInactiveInterval(Boolean.FALSE.equals(req.keepSignedIn()) ? 8 * 3600 : 7 * 24 * 3600);
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);

        UserEntity user = userRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
        return toDto(user);
    }

    @PostMapping("/register")
    @Transactional
    public ResponseEntity<AuthUserDto> register(
            @Valid @RequestBody RegisterRequest req
    ) {
        String requestedRole = req.role() == null ? "care_manager" : req.role().trim().toLowerCase(Locale.ROOT);
        if (!Set.of("care_manager", "data_engineer").contains(requestedRole)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Choose either care_manager or data_engineer."
            );
        }

        String normalizedEmail = req.email().trim().toLowerCase(Locale.ROOT);
        if ("data_engineer".equals(requestedRole) && !EngineerEmail.valid(req.email())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Use a Data Engineer email such as example_name@dataengineer.com.");
        }
        if (userRepository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        String organizationName = req.organisation().trim();
        String organizationSlug = toSlug(organizationName);
        OrganizationEntity org = organizationRepository.findBySlug(organizationSlug).orElse(null);
        if ("data_engineer".equals(requestedRole)) {
            if (org == null) {
                org = organizationRepository.findByNameIgnoreCase(organizationName).stream().findFirst().orElse(null);
            }
            if (org == null) {
                org = new OrganizationEntity();
                org.setId(UUID.randomUUID());
                org.setName(organizationName);
                org.setSlug(organizationSlug);
                org.setCreatedAt(Instant.now());
                org = organizationRepository.save(org);
            } else if (!org.getName().equalsIgnoreCase(organizationName)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "An organization with a similar name already exists. Contact its Data Engineer.");
            } else if (userRepository.existsByOrganizationIdAndRole(org.getId(), "data_engineer")) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This organization already has a Data Engineer.");
            }
        } else {
            // Older organizations may have a slug unrelated to their display name.
            var matches = organizationRepository.findByNameIgnoreCase(organizationName);
            if (matches.size() != 1) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Enter the exact organization name shown in the Data Engineer workspace.");
            }
            org = matches.get(0);
            if (!userRepository.existsByOrganizationIdAndRoleAndEnabledTrue(org.getId(), "data_engineer")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This organization is not registered yet. Ask its Data Engineer to create the organization first.");
            }
            Integer pending = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM care_manager_access_requests WHERE lower(email) = ? AND status = 'pending'", Integer.class, normalizedEmail);
            if (pending != null && pending > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "An access request for this email is already pending.");
            }
            jdbcTemplate.update("""
                    INSERT INTO care_manager_access_requests (id, organization_id, full_name, email, password_hash)
                    VALUES (?, ?, ?, ?, ?)
                    """, UUID.randomUUID(), org.getId(), req.fullName().trim(), normalizedEmail, passwordEncoder.encode(req.password()));
            return ResponseEntity.status(HttpStatus.ACCEPTED)
                    .body(new AuthUserDto(req.fullName().trim(), normalizedEmail, "care_manager", organizationName));
        }

        UserEntity user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setOrganization(org);
        user.setEmail(normalizedEmail);
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(requestedRole);
        user.setEnabled(true);
        user.setCreatedAt(Instant.now());
        try {
            userRepository.saveAndFlush(user);
        } catch (org.springframework.dao.DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The email or organization is already registered.");
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(user));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        ResponseCookie expired = ResponseCookie.from("RISKLENS_SESSION", "")
                .path("/")
                .maxAge(0)
                .httpOnly(true)
                .sameSite("Lax")
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, expired.toString());
        return ResponseEntity.noContent().build();
    }

    private static AuthUserDto toDto(UserEntity user) {
        return new AuthUserDto(
                user.getFullName(),
                user.getEmail(),
                user.getRole(),
                user.getOrganization().getName()
        );
    }

    private static String toSlug(String name) {
        String s = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (s.isBlank()) {
            return "org-" + UUID.randomUUID().toString().substring(0, 8);
        }
        return s.length() > 90 ? s.substring(0, 90) : s;
    }
}
