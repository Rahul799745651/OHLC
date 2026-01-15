package com.example.OHCL.Service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

/**
 * Example service showing how to parse JSON dynamically without knowing the structure.
 * This demonstrates using Jackson's JsonNode to navigate JSON structures at runtime.
 */
@Service
public class StockServiceExample {
    private final WebClient webClient = WebClient.create("https://query1.finance.yahoo.com");
    private final ObjectMapper objectMapper = new ObjectMapper();

    /**
     * Example: Parse JSON dynamically and extract values without knowing the exact structure.
     * This method demonstrates how to navigate JSON using JsonNode.
     */
    public Mono<String> getOhlcWithDynamicParsing(String symbol, String range) {
        String finalRange = (range == null || range.isEmpty()) ? "1mo" : range;

        return webClient.get()
                .uri(uriBuilder -> uriBuilder
                        .path("/v8/finance/chart/" + symbol + ".NS")
                        .queryParam("interval", "1d")
                        .queryParam("range", finalRange)
                        .build())
                .retrieve()
                .bodyToMono(String.class)
                .map(jsonString -> {
                    try {
                        // Parse JSON string into JsonNode (tree structure)
                        JsonNode rootNode = objectMapper.readTree(jsonString);
                        
                        // Example 1: Navigate using path (safest - returns null if path doesn't exist)
                        JsonNode chartNode = rootNode.path("chart");
                        JsonNode resultNode = chartNode.path("result");
                        
                        if (resultNode.isArray() && resultNode.size() > 0) {
                            JsonNode firstResult = resultNode.get(0);
                            
                            // Example 2: Get nested values
                            JsonNode metaNode = firstResult.path("meta");
                            String symbolName = metaNode.path("symbol").asText("N/A");
                            
                            // Example 3: Get arrays
                            JsonNode timestampArray = firstResult.path("timestamp");
                            JsonNode quoteNode = firstResult.path("indicators").path("quote").get(0);
                            JsonNode openArray = quoteNode.path("open");
                            JsonNode highArray = quoteNode.path("high");
                            JsonNode lowArray = quoteNode.path("low");
                            JsonNode closeArray = quoteNode.path("close");
                            
                            // Example 4: Check if node exists and has value
                            if (timestampArray.isArray() && timestampArray.size() > 0) {
                                long firstTimestamp = timestampArray.get(0).asLong();
                                // Example: Use the timestamp
                                System.out.println("First timestamp: " + firstTimestamp);
                                
                                // Example: Access OHLC arrays
                                if (openArray.isArray() && openArray.size() > 0) {
                                    double firstOpen = openArray.get(0).asDouble(0.0);
                                    System.out.println("First open: " + firstOpen);
                                }
                                if (highArray.isArray() && highArray.size() > 0) {
                                    double firstHigh = highArray.get(0).asDouble(0.0);
                                    System.out.println("First high: " + firstHigh);
                                }
                                if (lowArray.isArray() && lowArray.size() > 0) {
                                    double firstLow = lowArray.get(0).asDouble(0.0);
                                    System.out.println("First low: " + firstLow);
                                }
                            }
                            
                            // Example 5: Iterate over array elements
                            StringBuilder data = new StringBuilder();
                            data.append("Symbol: ").append(symbolName).append("\n");
                            
                            if (timestampArray.isArray() && closeArray.isArray()) {
                                int size = Math.min(timestampArray.size(), closeArray.size());
                                for (int i = 0; i < size; i++) {
                                    long timestamp = timestampArray.get(i).asLong();
                                    double close = closeArray.get(i).asDouble(0.0);
                                    data.append("Time: ").append(timestamp)
                                         .append(", Close: ").append(close).append("\n");
                                }
                            }
                            
                            return data.toString();
                        }
                        
                        // Example 6: Check node types
                        if (rootNode.isObject()) {
                            // It's a JSON object
                        } else if (rootNode.isArray()) {
                            // It's a JSON array
                        }
                        
                        return "No data found";
                        
                    } catch (Exception e) {
                        // If structure is unknown, you can still return the raw JSON
                        // or log the error and return a message
                        return "Error parsing JSON: " + e.getMessage() + "\nRaw JSON: " + jsonString;
                    }
                });
    }

    /**
     * Example: Extract specific value using path with fallback
     */
    public String extractValueSafely(JsonNode node, String path, String defaultValue) {
        String[] pathParts = path.split("\\.");
        JsonNode current = node;
        
        for (String part : pathParts) {
            if (current == null || !current.has(part)) {
                return defaultValue;
            }
            current = current.get(part);
        }
        
        return current.asText(defaultValue);
    }

    /**
     * Example: Check if a path exists in JSON
     */
    public boolean pathExists(JsonNode node, String path) {
        String[] pathParts = path.split("\\.");
        JsonNode current = node;
        
        for (String part : pathParts) {
            if (current == null || !current.has(part)) {
                return false;
            }
            current = current.get(part);
        }
        
        return current != null;
    }
}

