package com.example.OHCL.Model;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor

public class ohclResponse {
    private double open;
    private double high;
    private double low;
    private double close;

    public ohclResponse(double open, double high, double low, double close) {
        this.open = open;
        this.high = high;
        this.low = low;
        this.close = close;
    }
}
