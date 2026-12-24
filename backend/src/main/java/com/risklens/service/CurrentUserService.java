package com.risklens.service;

import com.risklens.domain.OrganizationEntity;
import com.risklens.domain.UserEntity;
import com.risklens.repo.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class CurrentUserService {

    private final UserRepository userRepository;

    public CurrentUserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public UserEntity requireCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || auth instanceof AnonymousAuthenticationToken) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Authentication required.");
        }
        String email = auth.getName();
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Session user no longer exists."));
    }

    public OrganizationEntity requireCurrentOrg() {
        return requireCurrentUser().getOrganization();
    }

    public void checkManager(java.util.UUID managerId) {
        var org = requireCurrentOrg().getId();
        userRepository.findById(managerId)
                .filter(u -> u.isEnabled() && "care_manager".equals(u.getRole()) && u.getWard() != null
                        && org.equals(u.getOrganization().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose an active ward in your organization."));
    }
}
