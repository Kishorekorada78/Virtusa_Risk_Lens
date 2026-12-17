package com.risklens.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

@Configuration
public class RestClientConfig {

    @Bean
    public RestClient mlRestClient(RiskLensProperties properties, @Value("${ML_SERVICE_TOKEN:}") String token) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(5));
        factory.setReadTimeout(Duration.ofSeconds(30));

        RestClient.Builder builder = RestClient.builder()
                .baseUrl(properties.getMlServiceUrl())
                .requestFactory(factory);
        if (!token.isBlank()) builder.defaultHeader("X-RiskLens-Service-Token", token);
        return builder.build();
    }
}
