package com.example.OHCL.Controller;

import com.example.OHCL.Service.StockService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.CrossOrigin;
import reactor.core.publisher.Mono;

@RestController
@CrossOrigin(origins = "*")
public class StockController {
    private final StockService stockService;
    
    public StockController(StockService stockService) {
        this.stockService = stockService;
    }
    
    @GetMapping(value = "/", produces = "text/html")
    public Mono<String> index() {
        try {
            java.io.InputStream inputStream = getClass().getClassLoader()
                    .getResourceAsStream("static/index.html");
            if (inputStream != null) {
                java.util.Scanner scanner = new java.util.Scanner(inputStream, "UTF-8")
                        .useDelimiter("\\A");
                String html = scanner.hasNext() ? scanner.next() : "";
                scanner.close();
                inputStream.close();
                return Mono.just(html);
            }
        } catch (Exception e) {
            // Fallback if file can't be read
        }
        return Mono.just("<!DOCTYPE html><html><head><meta http-equiv='refresh' content='0; url=/index.html'></head><body>Redirecting...</body></html>");
    }

    @GetMapping(value = "/health", produces = "application/json")
    public Mono<String> health() {
        return Mono.just("{\"status\": \"OK\", \"message\": \"OHCL API is running\"}");
    }

    @GetMapping(value = "/stocks/ohcl", produces = "application/json")
    public Mono<String> getOhlc(@RequestParam String symbol, 
                                @RequestParam(required = false, defaultValue = "1mo") String range) {
        return stockService.getOhlc(symbol, range);
    }
}
