package com.example.OHCL.Service;

import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

@Service
public class StockService {
    private final WebClient webClient = WebClient.create("https://query1.finance.yahoo.com");
    public Mono<String> getOhlc(String symbol, String range)
    {
        // Default to 1 month if range is not provided
        final String finalRange;
        final String interval;
        
        if (range == null || range.isEmpty()) {
            finalRange = "1mo";
            interval = "1d";
        } else {
            String rangeLower = range.toLowerCase();
            // For 15m and 1h, use maximum range to get all available data with that interval
            switch (rangeLower) {
                case "15m":
                    interval = "15m";
                    finalRange = "60d"; // Maximum range for 15-minute intervals (Yahoo Finance limit: 60 days)
                    break;
                case "1h":
                    interval = "1h";
                    finalRange = "60d"; // Maximum range for 1-hour intervals (Yahoo Finance limit: 60 days)
                    break;
                case "1d":
                    interval = "1d";
                    finalRange = "5y"; // For 1d interval, show maximum available daily data
                    break;
                case "5d":
                    interval = "1d";
                    finalRange = "5d"; // For 5d view, show 5 days of daily data
                    break;
                case "1mo":
                case "3mo":
                case "6mo":
                    interval = "1d";
                    finalRange = range;
                    break;
                case "1y":
                case "5y":
                    interval = "1d";
                    finalRange = range;
                    break;
                case "max":
                    interval = "1d";
                    finalRange = "max";
                    break;
                default:
                    interval = "1d";
                    finalRange = range;
            }
        }
        
        return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/v8/finance/chart/" + symbol + ".NS")
                        .queryParam("interval", interval)
                        .queryParam("range", finalRange)
                        .build())
                .retrieve()
                .onStatus(status -> !status.is2xxSuccessful(), response -> {
                    return response.bodyToMono(String.class)
                        .flatMap(body -> {
                            System.err.println("Yahoo Finance API Error - Status: " + response.statusCode());
                            System.err.println("Request: symbol=" + symbol + ", interval=" + interval + ", range=" + finalRange);
                            System.err.println("Response: " + body);
                            return Mono.error(new RuntimeException("Failed to fetch data: " + response.statusCode() + " - " + body));
                        });
                })
                .bodyToMono(String.class)
                .doOnError(error -> {
                    System.err.println("Error fetching stock data for " + symbol + " with interval=" + interval + ", range=" + finalRange);
                    System.err.println("Error: " + error.getMessage());
                });
    }
}
