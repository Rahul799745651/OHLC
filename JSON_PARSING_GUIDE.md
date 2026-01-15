# JSON Parsing Guide - Dynamic JSON Structure Handling

This guide explains how to parse JSON in Java when you don't know the exact structure beforehand.

## Overview

When working with external APIs (like Yahoo Finance), the JSON structure might be:
- Unknown or undocumented
- Variable (different structures for different responses)
- Complex and nested

Java provides several ways to handle this using **Jackson** (included with Spring Boot).

## Method 1: Using JsonNode (Recommended)

`JsonNode` is a tree model that allows you to navigate JSON dynamically without creating specific Java classes.

### Basic Usage

```java
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

ObjectMapper objectMapper = new ObjectMapper();
JsonNode rootNode = objectMapper.readTree(jsonString);
```

### Navigation Methods

#### 1. Path Navigation (Safest)
Returns `null` or empty node if path doesn't exist - won't throw exceptions:

```java
JsonNode chartNode = rootNode.path("chart");
JsonNode resultNode = chartNode.path("result");
JsonNode metaNode = resultNode.path("meta");
String symbol = metaNode.path("symbol").asText("N/A"); // "N/A" is default if not found
```

#### 2. Direct Access (Can throw exceptions)
Use when you're certain the path exists:

```java
JsonNode chartNode = rootNode.get("chart");
JsonNode resultNode = chartNode.get("result");
```

#### 3. Array Access

```java
JsonNode resultArray = rootNode.path("chart").path("result");
if (resultArray.isArray() && resultArray.size() > 0) {
    JsonNode firstResult = resultArray.get(0);
    JsonNode timestampArray = firstResult.path("timestamp");
    
    // Iterate over array
    for (JsonNode item : resultArray) {
        // Process each item
    }
}
```

### Type Conversion

```java
// Text values
String value = node.asText("default"); // Returns "default" if null
String value = node.asText(); // Returns empty string if null

// Numeric values
int intValue = node.asInt(0); // Default: 0
long longValue = node.asLong(0);
double doubleValue = node.asDouble(0.0);
boolean boolValue = node.asBoolean(false);
```

### Checking Node Types

```java
if (node.isObject()) {
    // It's a JSON object {}
}
if (node.isArray()) {
    // It's a JSON array []
}
if (node.isTextual()) {
    // It's a string
}
if (node.isNumber()) {
    // It's a number
}
if (node.isNull()) {
    // It's null
}
```

### Checking if Path Exists

```java
if (rootNode.has("chart")) {
    JsonNode chartNode = rootNode.get("chart");
}

// Check nested path
if (rootNode.has("chart") && rootNode.get("chart").has("result")) {
    // Path exists
}
```

## Method 2: Using Map<String, Object>

Convert JSON to a Map and navigate:

```java
ObjectMapper objectMapper = new ObjectMapper();
Map<String, Object> jsonMap = objectMapper.readValue(jsonString, Map.class);

Object chartObj = jsonMap.get("chart");
if (chartObj instanceof Map) {
    Map<String, Object> chartMap = (Map<String, Object>) chartObj;
    // Navigate further...
}
```

**Note**: This requires type casting and is less type-safe than JsonNode.

## Method 3: Using JsonPath (External Library)

For complex queries, you can use JsonPath:

```xml
<dependency>
    <groupId>com.jayway.jsonpath</groupId>
    <artifactId>json-path</artifactId>
</dependency>
```

```java
import com.jayway.jsonpath.JsonPath;

String symbol = JsonPath.read(jsonString, "$.chart.result[0].meta.symbol");
List<Double> closes = JsonPath.read(jsonString, "$.chart.result[0].indicators.quote[0].close[*]");
```

## Example: Yahoo Finance API Response

```json
{
  "chart": {
    "result": [
      {
        "meta": {
          "symbol": "RELIANCE.NS"
        },
        "timestamp": [1234567890, 1234567900],
        "indicators": {
          "quote": [
            {
              "open": [100.5, 101.2],
              "high": [102.0, 103.5],
              "low": [99.8, 100.5],
              "close": [101.0, 102.8]
            }
          ]
        }
      }
    ]
  }
}
```

### Parsing Example

```java
JsonNode rootNode = objectMapper.readTree(jsonString);
JsonNode chartNode = rootNode.path("chart");
JsonNode resultArray = chartNode.path("result");

if (resultArray.isArray() && resultArray.size() > 0) {
    JsonNode firstResult = resultArray.get(0);
    
    // Get metadata
    JsonNode meta = firstResult.path("meta");
    String symbol = meta.path("symbol").asText("N/A");
    
    // Get arrays
    JsonNode timestamps = firstResult.path("timestamp");
    JsonNode quote = firstResult.path("indicators")
                                .path("quote")
                                .get(0); // First quote object
    
    JsonNode opens = quote.path("open");
    JsonNode highs = quote.path("high");
    JsonNode lows = quote.path("low");
    JsonNode closes = quote.path("close");
    
    // Process data
    if (timestamps.isArray() && closes.isArray()) {
        int size = Math.min(timestamps.size(), closes.size());
        for (int i = 0; i < size; i++) {
            long timestamp = timestamps.get(i).asLong();
            double close = closes.get(i).asDouble(0.0);
            // Use the data...
        }
    }
}
```

## Error Handling

Always wrap JSON parsing in try-catch:

```java
try {
    JsonNode rootNode = objectMapper.readTree(jsonString);
    // Process JSON...
} catch (JsonProcessingException e) {
    // Handle parsing error
    logger.error("Failed to parse JSON", e);
    // Return default value or throw custom exception
} catch (Exception e) {
    // Handle other errors
    logger.error("Unexpected error", e);
}
```

## Best Practices

1. **Use `path()` instead of `get()`** - More defensive, won't throw exceptions
2. **Always check `isArray()` before accessing array elements**
3. **Use default values** with `asText("default")`, `asInt(0)`, etc.
4. **Check for null** before accessing nested paths
5. **Log the raw JSON** when debugging to understand the structure
6. **Use `has()` to check existence** before accessing

## See Also

- `StockServiceExample.java` - Complete working example
- [Jackson JsonNode Documentation](https://fasterxml.github.io/jackson-databind/javadoc/2.13/com/fasterxml/jackson/databind/JsonNode.html)
- [Jackson User Guide](https://github.com/FasterXML/jackson-docs)

