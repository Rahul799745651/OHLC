// Global variables
let currentSymbol = '';
let tradingChart = null;
let lineSeries = null;
let candlestickSeries = null;
let volumeSeries = null;
let chartData = null;
let volumeData = null;
let chartType = 'candlestick';
let drawingMode = null;
let trendLines = [];
let supportLines = []; // Auto-detected support lines
let resistanceLines = []; // Auto-detected resistance lines
let autoTrendLines = []; // Auto-detected trendlines
let showVolume = true; // Volume always visible

// Drawing state for click-and-drag
let isDrawing = false;
let drawStartPoint = null;
let previewLine = null;

// Pattern detection state
let patternMarkers = [];
let currentPattern = null;

// DOM elements
let symbolInput, rangeSelect, searchBtn, btnText, loadingSpinner, errorMessage;
let resultsSection, welcomeState, stockInfoBar, chartControlsBar;
let stockSymbol, openValue, highValue, lowValue, closeValue;
let currentPrice, priceChange, priceChangePercent, volumeValue, prevCloseValue;

// Initialize DOM elements
function getDOMElements() {
    symbolInput = document.getElementById('symbolInput');
    rangeSelect = document.getElementById('rangeSelect');
    searchBtn = document.getElementById('searchBtn');
    btnText = document.getElementById('btnText');
    loadingSpinner = document.getElementById('loadingSpinner');
    errorMessage = document.getElementById('errorMessage');
    resultsSection = document.getElementById('resultsSection');
    welcomeState = document.getElementById('welcomeState');
    stockInfoBar = document.getElementById('stockInfoBar');
    chartControlsBar = document.getElementById('chartControlsBar');
    stockSymbol = document.getElementById('stockSymbol');
    openValue = document.getElementById('openValue');
    highValue = document.getElementById('highValue');
    lowValue = document.getElementById('lowValue');
    closeValue = document.getElementById('closeValue');
    currentPrice = document.getElementById('currentPrice');
    priceChange = document.getElementById('priceChange');
    priceChangePercent = document.getElementById('priceChangePercent');
    volumeValue = document.getElementById('volumeValue');
    prevCloseValue = document.getElementById('prevCloseValue');
    
    return symbolInput && searchBtn && resultsSection;
}

// Quick search from popular stocks
function quickSearch(symbol) {
    if (symbolInput) {
        symbolInput.value = symbol;
        fetchStockData();
    }
}

// Main function to fetch stock data
async function fetchStockData() {
    if (!symbolInput) return;
    
    const symbol = symbolInput.value.trim().toUpperCase();
    
    if (!symbol) {
        showError('Please enter a stock symbol');
        return;
    }

    setLoadingState(true);
    hideError();

    try {
        const range = rangeSelect ? rangeSelect.value : '1mo';
        const url = `/stocks/ohcl?symbol=${encodeURIComponent(symbol)}&range=${encodeURIComponent(range)}`;
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.text();
        currentSymbol = symbol;
        displayResults(data);
        
    } catch (error) {
        console.error('Error fetching stock data:', error);
        showError(`Failed to fetch data for ${symbol}. Please check the symbol and try again.`);
    } finally {
        setLoadingState(false);
    }
}

// Display the results
function displayResults(data) {
    try {
        const jsonData = JSON.parse(data);
        
        const chart = jsonData.chart;
        if (!chart || !chart.result || chart.result.length === 0) {
            throw new Error('No data found for this symbol');
        }

        const result = chart.result[0];
        const meta = result.meta;
        const indicators = result.indicators;
        
        if (!indicators || !indicators.quote || !indicators.quote[0]) {
            throw new Error('No quote data available');
        }

        const quote = indicators.quote[0];
        const timestamps = result.timestamp;
        
        const latestIndex = timestamps.length - 1;
        const latestQuote = {
            open: quote.open[latestIndex],
            high: quote.high[latestIndex],
            low: quote.low[latestIndex],
            close: quote.close[latestIndex],
            volume: quote.volume && quote.volume[latestIndex] ? quote.volume[latestIndex] : null
        };
        
        const previousClose = meta.regularMarketPreviousClose || 
                             (latestIndex > 0 ? quote.close[latestIndex - 1] : latestQuote.close);
        
        const priceChangeValue = latestQuote.close - previousClose;
        const priceChangePercentValue = previousClose > 0 ? ((priceChangeValue / previousClose) * 100) : 0;
        const isPositive = priceChangeValue >= 0;

        // Update UI elements
        if (stockSymbol) stockSymbol.textContent = currentSymbol;
        
        if (currentPrice) currentPrice.textContent = formatPrice(latestQuote.close);
        if (priceChange) {
            priceChange.textContent = (isPositive ? '+' : '') + formatPrice(priceChangeValue);
            priceChange.className = 'price-change ' + (isPositive ? 'positive' : 'negative');
        }
        if (priceChangePercent) {
            priceChangePercent.textContent = (isPositive ? '+' : '') + priceChangePercentValue.toFixed(2) + '%';
            priceChangePercent.className = 'price-change-percent ' + (isPositive ? 'positive' : 'negative');
        }
        
        if (openValue) openValue.textContent = formatPriceShort(latestQuote.open);
        if (highValue) highValue.textContent = formatPriceShort(latestQuote.high);
        if (lowValue) lowValue.textContent = formatPriceShort(latestQuote.low);
        if (closeValue) closeValue.textContent = formatPriceShort(latestQuote.close);
        
        if (volumeValue) volumeValue.textContent = latestQuote.volume ? formatVolume(latestQuote.volume) : 'N/A';
        if (prevCloseValue) prevCloseValue.textContent = formatPriceShort(previousClose);

        // Prepare chart data
        chartData = prepareChartData(quote, timestamps);
        volumeData = prepareVolumeData(quote, timestamps);
        
        if (chartData && chartData.length > 0) {
            initChart();
            renderChart();
        }
        
        showResults();
        
    } catch (error) {
        console.error('Error parsing data:', error);
        showError(`Error parsing data: ${error.message}`);
    }
}

// Prepare chart data
function prepareChartData(quote, timestamps) {
    const data = [];
    
    for (let i = 0; i < timestamps.length; i++) {
        const open = quote.open && quote.open[i] != null ? parseFloat(quote.open[i]) : null;
        const high = quote.high && quote.high[i] != null ? parseFloat(quote.high[i]) : null;
        const low = quote.low && quote.low[i] != null ? parseFloat(quote.low[i]) : null;
        const close = quote.close && quote.close[i] != null ? parseFloat(quote.close[i]) : null;
        const timestamp = timestamps[i];
        
        if (open > 0 && high > 0 && low > 0 && close > 0 && timestamp) {
            const time = typeof timestamp === 'number' ? timestamp : parseInt(timestamp);
            
            if (!isNaN(time) && time > 0) {
                if (high >= low && high >= Math.max(open, close) && low <= Math.min(open, close)) {
                    data.push({
                        time: time,
                        open: open,
                        high: high,
                        low: low,
                        close: close,
                        value: close
                    });
                }
            }
        }
    }
    
    return data;
}

// Prepare volume data
function prepareVolumeData(quote, timestamps) {
    const data = [];
    
    if (!quote.volume) return data;
    
    for (let i = 0; i < timestamps.length; i++) {
        const volume = quote.volume && quote.volume[i] != null ? parseFloat(quote.volume[i]) : null;
        const close = quote.close && quote.close[i] != null ? parseFloat(quote.close[i]) : null;
        const open = quote.open && quote.open[i] != null ? parseFloat(quote.open[i]) : null;
        const timestamp = timestamps[i];
        
        if (volume != null && !isNaN(volume) && volume >= 0 && timestamp != null) {
            const time = typeof timestamp === 'number' ? timestamp : parseInt(timestamp);
            
            if (!isNaN(time) && time > 0) {
                const isUp = close != null && open != null && close >= open;
                data.push({
                    time: time,
                    value: volume,
                    color: isUp ? 'rgba(38, 166, 154, 0.6)' : 'rgba(239, 83, 80, 0.6)',
                });
            }
        }
    }
    
    return data;
}

// Initialize chart
function initChart() {
    try {
        const tradingChartDiv = document.getElementById('tradingChart');
        
        if (!tradingChartDiv) {
            console.error('Chart container not found');
            return;
        }
        
        if (typeof LightweightCharts === 'undefined') {
            console.error('LightweightCharts library not loaded');
            showError('Chart library failed to load. Please refresh the page.');
            return;
        }
        
        // Remove existing chart
        if (tradingChart) {
            try {
                tradingChart.remove();
            } catch (e) {}
            tradingChart = null;
        }
        
        // Get container dimensions
        const chartWrapper = tradingChartDiv.parentElement;
        const containerWidth = chartWrapper.clientWidth || window.innerWidth;
        const containerHeight = chartWrapper.clientHeight || 500;
        
        // Create chart with light theme
        tradingChart = LightweightCharts.createChart(tradingChartDiv, {
            width: containerWidth,
            height: containerHeight,
            layout: {
                background: { type: 'solid', color: '#ffffff' },
                textColor: '#191919',
                fontSize: 12,
                fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, sans-serif',
            },
            grid: {
                vertLines: { color: '#e0e3eb', visible: true },
                horzLines: { color: '#e0e3eb', visible: true },
            },
            rightPriceScale: {
                borderColor: '#d1d4dc',
                scaleMargins: { top: 0.1, bottom: 0.25 }, // Leave room for volume
            },
            timeScale: {
                borderColor: '#d1d4dc',
                timeVisible: true,
                secondsVisible: false,
            },
            crosshair: {
                mode: 1,
                vertLine: { color: '#758696', width: 1, style: 2 },
                horzLine: { color: '#758696', width: 1, style: 2 },
            },
        });

        createSeriesForChartType();
        setupChartDrawing();
        
        // Handle resize
        const resizeObserver = new ResizeObserver(entries => {
            if (tradingChart && entries[0]) {
                const { width, height } = entries[0].contentRect;
                tradingChart.resize(width, height);
            }
        });
        resizeObserver.observe(chartWrapper);
        
    } catch (error) {
        console.error('Error initializing chart:', error);
        showError('Failed to initialize chart.');
    }
}

// Create series based on chart type
function createSeriesForChartType() {
    if (!tradingChart) return;
    
    // Remove existing series
    if (lineSeries) {
        try { tradingChart.removeSeries(lineSeries); } catch (e) {}
        lineSeries = null;
    }
    
    if (candlestickSeries) {
        try { tradingChart.removeSeries(candlestickSeries); } catch (e) {}
        candlestickSeries = null;
    }
    
    if (volumeSeries) {
        try { tradingChart.removeSeries(volumeSeries); } catch (e) {}
        volumeSeries = null;
    }
    
    try {
        // Create main series
        if (chartType === 'candlestick') {
            candlestickSeries = tradingChart.addCandlestickSeries({
                upColor: '#26a69a',
                downColor: '#ef5350',
                borderVisible: false,
                wickUpColor: '#26a69a',
                wickDownColor: '#ef5350',
                priceScaleId: 'right',
            });
        } else {
            lineSeries = tradingChart.addLineSeries({
                color: '#2962ff',
                lineWidth: 2,
                priceScaleId: 'right',
            });
        }
        
        // Always create volume series at bottom
        volumeSeries = tradingChart.addHistogramSeries({
            priceFormat: { type: 'volume' },
            priceScaleId: 'volume',
            scaleMargins: { top: 0.85, bottom: 0 },
        });
        
        // Configure volume scale
        tradingChart.priceScale('volume').applyOptions({
            scaleMargins: { top: 0.85, bottom: 0 },
            borderVisible: false,
        });
        
    } catch (error) {
        console.error('Error creating series:', error);
    }
}

// Set chart type
function setChartType(type) {
    chartType = type;
    
    const lineBtn = document.getElementById('lineBtn');
    const candlestickBtn = document.getElementById('candlestickBtn');
    
    if (lineBtn && candlestickBtn) {
        lineBtn.classList.remove('active');
        candlestickBtn.classList.remove('active');
        
        if (type === 'line') {
            lineBtn.classList.add('active');
        } else {
            candlestickBtn.classList.add('active');
        }
    }
    
    disableDrawingMode();
    
    // Clear patterns when switching chart type
    clearPatternMarkers();
    const patternSelect = document.getElementById('patternSelect');
    if (patternSelect) patternSelect.value = '';
    
    if (chartData && chartData.length > 0) {
        createSeriesForChartType();
        renderChart();
    }
}

// Render chart with data
function renderChart() {
    if (!tradingChart || !chartData || chartData.length === 0) return;

    try {
        if (chartType === 'candlestick' && candlestickSeries) {
            const validData = chartData.map(item => ({
                time: item.time,
                open: item.open,
                high: item.high,
                low: item.low,
                close: item.close
            }));
            candlestickSeries.setData(validData);
        } else if (lineSeries) {
            const validData = chartData.map(item => ({
                time: item.time,
                value: item.close
            }));
            lineSeries.setData(validData);
        }
        
        // Always show volume
        if (volumeSeries && volumeData && volumeData.length > 0) {
            volumeSeries.setData(volumeData);
        }
        
        tradingChart.timeScale().fitContent();
        
        // Re-apply pattern markers if a pattern is selected
        if (currentPattern && chartType === 'candlestick') {
            const patterns = scanForPatterns(currentPattern);
            displayPatternMarkers(patterns);
            updatePatternStatus(currentPattern, patterns.length);
        }
        
    } catch (error) {
        console.error('Error rendering chart:', error);
    }
}

// Utility functions
function formatPrice(price) {
    if (price === null || price === undefined || isNaN(price)) return '-';
    return `₹${price.toFixed(2)}`;
}

function formatPriceShort(price) {
    if (price === null || price === undefined || isNaN(price)) return '-';
    return price.toFixed(2);
}

function formatVolume(volume) {
    if (volume === null || volume === undefined || isNaN(volume)) return '-';
    if (volume >= 1000000000) return (volume / 1000000000).toFixed(2) + 'B';
    if (volume >= 1000000) return (volume / 1000000).toFixed(2) + 'M';
    if (volume >= 1000) return (volume / 1000).toFixed(2) + 'K';
    return volume.toLocaleString();
}

// Change time interval
function changeInterval(interval) {
    if (!rangeSelect) return;
    
    rangeSelect.value = interval;
    
    const intervalButtons = document.querySelectorAll('.interval-btn');
    intervalButtons.forEach(btn => {
        if (btn.getAttribute('data-interval') === interval) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    if (currentSymbol) {
        fetchStockData();
    }
}

function setLoadingState(loading) {
    if (!searchBtn || !btnText || !loadingSpinner) return;
    
    if (loading) {
        searchBtn.disabled = true;
        btnText.style.display = 'none';
        loadingSpinner.style.display = 'inline-block';
    } else {
        searchBtn.disabled = false;
        btnText.style.display = 'inline';
        loadingSpinner.style.display = 'none';
    }
}

function showError(message) {
    if (!errorMessage) return;
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
}

function hideError() {
    if (!errorMessage) return;
    errorMessage.style.display = 'none';
}

function showResults() {
    if (welcomeState) welcomeState.style.display = 'none';
    if (stockInfoBar) stockInfoBar.style.display = 'flex';
    if (chartControlsBar) chartControlsBar.style.display = 'flex';
    if (resultsSection) resultsSection.style.display = 'flex';
}

// =====================================================
// DRAWING TOOLS - Click and Drag Implementation
// =====================================================

let lastCrosshairPrice = null;
let lastCrosshairTime = null;

function setupChartDrawing() {
    if (!tradingChart) return;
    
    const tradingChartDiv = document.getElementById('tradingChart');
    if (!tradingChartDiv) return;
    
    // Remove old event listeners
    tradingChartDiv.removeEventListener('mousedown', handleMouseDown);
    tradingChartDiv.removeEventListener('mousemove', handleMouseMove);
    tradingChartDiv.removeEventListener('mouseup', handleMouseUp);
    tradingChartDiv.removeEventListener('mouseleave', handleMouseLeave);
    
    function getActiveSeries() {
        return chartType === 'candlestick' ? candlestickSeries : lineSeries;
    }
    
    // Track crosshair position for price/time coordinates
    tradingChart.subscribeCrosshairMove((param) => {
        if (param && param.time) {
            lastCrosshairTime = param.time;
        }
        if (param && param.seriesData) {
            const activeSeries = getActiveSeries();
            if (activeSeries && param.seriesData.has(activeSeries)) {
                const data = param.seriesData.get(activeSeries);
                if (data) {
                    lastCrosshairPrice = data.close || data.value;
                }
            }
        }
    });
    
    // Add new event listeners
    tradingChartDiv.addEventListener('mousedown', handleMouseDown);
    tradingChartDiv.addEventListener('mousemove', handleMouseMove);
    tradingChartDiv.addEventListener('mouseup', handleMouseUp);
    tradingChartDiv.addEventListener('mouseleave', handleMouseLeave);
}

// Get chart coordinates from mouse event
function getChartCoordinates(event) {
    const tradingChartDiv = document.getElementById('tradingChart');
    if (!tradingChartDiv || !tradingChart || !chartData || chartData.length === 0) return null;
    
    const rect = tradingChartDiv.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    // Get time from x coordinate
    const timeScale = tradingChart.timeScale();
    const time = timeScale.coordinateToTime(x);
    
    // Get price from y coordinate using price scale
    const priceScale = tradingChart.priceScale('right');
    
    // Calculate price from y position
    const prices = chartData.map(item => item.close);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);
    
    // Approximate price calculation based on y position
    // Account for chart margins (top: 0.1, bottom: 0.25 for volume)
    const chartHeight = rect.height;
    const topMargin = chartHeight * 0.1;
    const bottomMargin = chartHeight * 0.25;
    const priceAreaHeight = chartHeight - topMargin - bottomMargin;
    
    const adjustedY = y - topMargin;
    const normalizedY = Math.max(0, Math.min(1, adjustedY / priceAreaHeight));
    const price = maxPrice - (normalizedY * (maxPrice - minPrice));
    
    if (!time) {
        // Fallback: use first/last time if coordinate is out of range
        const firstTime = chartData[0].time;
        const lastTime = chartData[chartData.length - 1].time;
        const timeRange = lastTime - firstTime;
        const normalizedX = x / rect.width;
        const estimatedTime = firstTime + (normalizedX * timeRange);
        return { time: estimatedTime, price: price, x: x, y: y };
    }
    
    return { time: time, price: price, x: x, y: y };
}

// Mouse down - start drawing
function handleMouseDown(event) {
    if (!drawingMode) return;
    
    const coords = getChartCoordinates(event);
    if (!coords) return;
    
    isDrawing = true;
    drawStartPoint = coords;
    
    // Create preview line
    createPreviewLine(drawStartPoint, drawStartPoint);
    
    event.preventDefault();
}

// Mouse move - update preview line
function handleMouseMove(event) {
    if (!drawingMode || !isDrawing || !drawStartPoint) return;
    
    const coords = getChartCoordinates(event);
    if (!coords) return;
    
    updatePreviewLine(drawStartPoint, coords);
}

// Mouse up - complete the line
function handleMouseUp(event) {
    if (!drawingMode || !isDrawing || !drawStartPoint) return;
    
    const coords = getChartCoordinates(event);
    if (!coords) return;
    
    // Check if we actually moved (not just a click)
    const distance = Math.sqrt(
        Math.pow(coords.x - drawStartPoint.x, 2) + 
        Math.pow(coords.y - drawStartPoint.y, 2)
    );
    
    if (distance > 10) { // Minimum drag distance
        // Remove preview and draw final line
        removePreviewLine();
        
        if (drawingMode === 'trendline') {
            drawTrendline(drawStartPoint, coords);
            showMessage('Trendline drawn! Click and drag to draw another.');
        } else if (drawingMode === 'horizontal') {
            drawHorizontalLine(drawStartPoint);
            showMessage('Support/Resistance line drawn!');
        }
    } else {
        // Just a click for horizontal line
        if (drawingMode === 'horizontal') {
            removePreviewLine();
            drawHorizontalLine(coords);
            showMessage('Support/Resistance line drawn!');
        } else {
            removePreviewLine();
            showMessage('Drag to draw a trendline');
        }
    }
    
    // Reset drawing state but keep mode active
    isDrawing = false;
    drawStartPoint = null;
}

// Mouse leave - cancel current drawing
function handleMouseLeave(event) {
    if (isDrawing) {
        removePreviewLine();
        isDrawing = false;
        drawStartPoint = null;
    }
}

// Create preview line (dashed)
function createPreviewLine(point1, point2) {
    if (!tradingChart) return;
    
    removePreviewLine(); // Remove any existing preview
    
    try {
        previewLine = tradingChart.addLineSeries({
            color: 'rgba(41, 98, 255, 0.6)',
            lineWidth: 2,
            lineStyle: 2, // Dashed
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
        });
        
        if (drawingMode === 'horizontal') {
            // Horizontal line spans full chart
            const firstTime = chartData[0].time;
            const lastTime = chartData[chartData.length - 1].time;
            previewLine.setData([
                { time: firstTime, value: point1.price },
                { time: lastTime, value: point1.price }
            ]);
        } else {
            previewLine.setData([
                { time: point1.time, value: point1.price },
                { time: point2.time, value: point2.price }
            ]);
        }
    } catch (error) {
        console.error('Error creating preview line:', error);
    }
}

// Update preview line position
function updatePreviewLine(point1, point2) {
    if (!previewLine || !tradingChart) return;
    
    try {
        if (drawingMode === 'horizontal') {
            // Horizontal line at current y position
            const firstTime = chartData[0].time;
            const lastTime = chartData[chartData.length - 1].time;
            previewLine.setData([
                { time: firstTime, value: point2.price },
                { time: lastTime, value: point2.price }
            ]);
        } else {
            // Trendline from start to current position
            const lineData = [
                { time: point1.time, value: point1.price },
                { time: point2.time, value: point2.price }
            ];
            
            // Sort by time to ensure proper rendering
            lineData.sort((a, b) => a.time - b.time);
            previewLine.setData(lineData);
        }
    } catch (error) {
        console.error('Error updating preview line:', error);
    }
}

// Remove preview line
function removePreviewLine() {
    if (previewLine && tradingChart) {
        try {
            tradingChart.removeSeries(previewLine);
        } catch (e) {}
        previewLine = null;
    }
}

// Enable/disable chart interaction (scrolling, dragging)
function setChartInteractionEnabled(enabled) {
    if (!tradingChart) return;
    
    tradingChart.applyOptions({
        handleScroll: enabled,
        handleScale: enabled,
    });
}

// Handle drawing tool selection
function handleDrawingToolChange(value) {
    if (!value || value === '') {
        disableDrawingMode();
        return;
    }
    
    // Cancel any in-progress drawing
    if (isDrawing) {
        removePreviewLine();
        isDrawing = false;
        drawStartPoint = null;
    }
    
    drawingMode = value;
    
    // Disable chart dragging/scrolling while in drawing mode
    setChartInteractionEnabled(false);
    
    const tradingChartDiv = document.getElementById('tradingChart');
    if (tradingChartDiv) {
        tradingChartDiv.classList.add('drawing-active');
    }
    
    if (value === 'trendline') {
        showMessage('Click and drag on the chart to draw a trendline');
    } else if (value === 'horizontal') {
        showMessage('Click on the chart to draw a support/resistance line');
    } else if (value === 'auto') {
        drawAutoSupportResistanceTrendlines();
        // Reset dropdown after auto-drawing
        setTimeout(() => {
            const select = document.getElementById('drawingToolSelect');
            if (select) select.value = '';
            disableDrawingMode();
        }, 100);
    }
}

// Disable drawing mode
function disableDrawingMode() {
    // Cancel any in-progress drawing
    if (isDrawing) {
        removePreviewLine();
        isDrawing = false;
        drawStartPoint = null;
    }
    
    drawingMode = null;
    
    // Re-enable chart dragging/scrolling
    setChartInteractionEnabled(true);
    
    const drawingToolSelect = document.getElementById('drawingToolSelect');
    if (drawingToolSelect) drawingToolSelect.value = '';
    
    const tradingChartDiv = document.getElementById('tradingChart');
    if (tradingChartDiv) {
        tradingChartDiv.classList.remove('drawing-active');
    }
}

// Draw final trendline
function drawTrendline(point1, point2) {
    if (!tradingChart) return;
    
    try {
        const lineData = [
            { time: point1.time, value: point1.price },
            { time: point2.time, value: point2.price }
        ];
        
        // Sort by time
        lineData.sort((a, b) => a.time - b.time);
        
        const newLineSeries = tradingChart.addLineSeries({
            color: '#2962ff',
            lineWidth: 2,
            lineStyle: 0, // Solid
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
        });
        
        newLineSeries.setData(lineData);
        trendLines.push({ series: newLineSeries, type: 'trendline' });
        
    } catch (error) {
        console.error('Error drawing trendline:', error);
    }
}

// Draw horizontal support/resistance line
function drawHorizontalLine(point) {
    if (!tradingChart || !chartData || chartData.length === 0) return;
    
    try {
        const firstTime = chartData[0].time;
        const lastTime = chartData[chartData.length - 1].time;
        
        const lineData = [
            { time: firstTime, value: point.price },
            { time: lastTime, value: point.price }
        ];
        
        const newLineSeries = tradingChart.addLineSeries({
            color: '#ff9800',
            lineWidth: 2,
            lineStyle: 2, // Dashed for S/R lines
            priceLineVisible: false,
            lastValueVisible: true,
            crosshairMarkerVisible: false,
        });
        
        newLineSeries.setData(lineData);
        trendLines.push({ series: newLineSeries, type: 'horizontal', price: point.price });
        
    } catch (error) {
        console.error('Error drawing horizontal line:', error);
    }
}

// Clear all drawn lines
function clearAllLines() {
    if (!tradingChart) return;
    
    // Clear manually drawn lines
    trendLines.forEach(line => {
        try {
            if (line.series) tradingChart.removeSeries(line.series);
        } catch (e) {}
    });
    trendLines = [];
    
    // Clear auto-detected support lines
    supportLines.forEach(line => {
        try {
            if (line.series) tradingChart.removeSeries(line.series);
        } catch (e) {}
    });
    supportLines = [];
    
    // Clear auto-detected resistance lines
    resistanceLines.forEach(line => {
        try {
            if (line.series) tradingChart.removeSeries(line.series);
        } catch (e) {}
    });
    resistanceLines = [];
    
    // Clear auto-detected trendlines
    autoTrendLines.forEach(line => {
        try {
            if (line.series) tradingChart.removeSeries(line.series);
        } catch (e) {}
    });
    autoTrendLines = [];
    
    removePreviewLine();
    isDrawing = false;
    drawStartPoint = null;
    
    disableDrawingMode();
    showMessage('All lines cleared');
}

// =====================================================
// AUTO DETECTION: Support, Resistance, and Trendlines
// =====================================================

// Auto-detect and draw support, resistance, and trendlines
function drawAutoSupportResistanceTrendlines() {
    if (!tradingChart || !chartData || chartData.length === 0) {
        showMessage('Please load chart data first');
        return;
    }

    // Clear existing auto-drawn lines first
    clearAutoLines();

    try {
        // Only detect and draw trendlines (support/resistance lines removed for clean white background)
        const trendlines = detectTrendlines(chartData);
        trendlines.forEach(trendline => {
            drawAutoTrendline(trendline.startPoint, trendline.endPoint, trendline.type);
        });
        
        showMessage(`Auto-drawn: ${trendlines.length} trendlines`);
        
    } catch (error) {
        console.error('Error in auto detection:', error);
        showMessage('Error detecting trendlines');
    }
}

// Clear only auto-drawn lines
function clearAutoLines() {
    if (!tradingChart) return;
    
    // Clear auto-detected support lines
    supportLines.forEach(line => {
        try {
            if (line.series) tradingChart.removeSeries(line.series);
        } catch (e) {
            console.warn('Error removing support line:', e);
        }
    });
    supportLines = [];
    
    // Clear auto-detected resistance lines
    resistanceLines.forEach(line => {
        try {
            if (line.series) tradingChart.removeSeries(line.series);
        } catch (e) {
            console.warn('Error removing resistance line:', e);
        }
    });
    resistanceLines = [];
    
    // Clear auto-detected trendlines
    autoTrendLines.forEach(line => {
        try {
            if (line.series) tradingChart.removeSeries(line.series);
        } catch (e) {
            console.warn('Error removing auto trendline:', e);
        }
    });
    autoTrendLines = [];
}

// Detect support levels (local minima)
function detectSupportLevels(data, lookback = 5) {
    const supportLevels = [];
    
    if (!data || data.length < lookback * 2) return supportLevels;
    
    for (let i = lookback; i < data.length - lookback; i++) {
        const currentLow = data[i].low;
        let isLocalMin = true;
        
        // Check if current point is lower than surrounding points
        for (let j = i - lookback; j <= i + lookback; j++) {
            if (j !== i && data[j] && data[j].low < currentLow) {
                isLocalMin = false;
                break;
            }
        }
        
        if (isLocalMin) {
            // Check if this level is significant (not too close to existing levels)
            const isSignificant = supportLevels.every(level => {
                const priceDiff = Math.abs(level.price - currentLow);
                const percentDiff = priceDiff / currentLow;
                return percentDiff > 0.02; // 2% difference
            });
            
            if (isSignificant) {
                supportLevels.push({
                    price: currentLow,
                    time: data[i].time,
                    strength: calculateLevelStrength(data, currentLow, 'support')
                });
            }
        }
    }
    
    // Sort by strength and return top 3-5
    return supportLevels
        .sort((a, b) => b.strength - a.strength)
        .slice(0, 5);
}

// Detect resistance levels (local maxima)
function detectResistanceLevels(data, lookback = 5) {
    const resistanceLevels = [];
    
    if (!data || data.length < lookback * 2) return resistanceLevels;
    
    for (let i = lookback; i < data.length - lookback; i++) {
        const currentHigh = data[i].high;
        let isLocalMax = true;
        
        // Check if current point is higher than surrounding points
        for (let j = i - lookback; j <= i + lookback; j++) {
            if (j !== i && data[j] && data[j].high > currentHigh) {
                isLocalMax = false;
                break;
            }
        }
        
        if (isLocalMax) {
            // Check if this level is significant
            const isSignificant = resistanceLevels.every(level => {
                const priceDiff = Math.abs(level.price - currentHigh);
                const percentDiff = priceDiff / currentHigh;
                return percentDiff > 0.02; // 2% difference
            });
            
            if (isSignificant) {
                resistanceLevels.push({
                    price: currentHigh,
                    time: data[i].time,
                    strength: calculateLevelStrength(data, currentHigh, 'resistance')
                });
            }
        }
    }
    
    // Sort by strength and return top 3-5
    return resistanceLevels
        .sort((a, b) => b.strength - a.strength)
        .slice(0, 5);
}

// Calculate strength of a support/resistance level
function calculateLevelStrength(data, price, type) {
    let touches = 0;
    const tolerance = price * 0.01; // 1% tolerance
    
    data.forEach(candle => {
        if (type === 'support') {
            if (Math.abs(candle.low - price) <= tolerance) touches++;
        } else {
            if (Math.abs(candle.high - price) <= tolerance) touches++;
        }
    });
    
    return touches;
}

// Detect trendlines (connecting only the latest significant price points)
function detectTrendlines(data) {
    const trendlines = [];
    
    if (!data || data.length < 20) return trendlines;
    
    // Focus on the most recent 70% of data for cleaner, more relevant trendlines
    const recentDataStart = Math.floor(data.length * 0.3);
    const recentData = data.slice(recentDataStart);
    const currentPrice = data[data.length - 1].close;
    
    // Detect uptrend (connecting higher lows) - SUPPORT LINE - Priority 1
    const higherLows = detectHigherLows(recentData, 5);
    if (higherLows.length >= 2) {
        // Connect the most significant higher lows (at least 2-3 points)
        const significantLows = higherLows.slice(-4); // Get last 4 points for better line
        if (significantLows.length >= 2) {
            // Calculate how many times price touched this trendline
            const touches = countTrendlineTouches(data, significantLows[0], significantLows[significantLows.length - 1], 'support');
            
            trendlines.push({
                startPoint: { time: significantLows[0].time, price: significantLows[0].price },
                endPoint: { time: significantLows[significantLows.length - 1].time, price: significantLows[significantLows.length - 1].price },
                type: 'uptrend',
                touches: touches,
                priority: 1, // Higher priority for support lines
                distanceFromCurrent: Math.abs(currentPrice - significantLows[significantLows.length - 1].price)
            });
        }
    }
    
    // Detect downtrend (connecting lower highs) - RESISTANCE LINE - Priority 2
    const lowerHighs = detectLowerHighs(recentData, 5);
    if (lowerHighs.length >= 2) {
        const significantHighs = lowerHighs.slice(-4); // Get last 4 points
        if (significantHighs.length >= 2) {
            const touches = countTrendlineTouches(data, significantHighs[0], significantHighs[significantHighs.length - 1], 'resistance');
            
            trendlines.push({
                startPoint: { time: significantHighs[0].time, price: significantHighs[0].price },
                endPoint: { time: significantHighs[significantHighs.length - 1].time, price: significantHighs[significantHighs.length - 1].price },
                type: 'downtrend',
                touches: touches,
                priority: 2, // Lower priority for resistance lines
                distanceFromCurrent: Math.abs(currentPrice - significantHighs[significantHighs.length - 1].price)
            });
        }
    }
    
    // Smart selection: Prioritize support lines (uptrends), then consider touches and relevance
    if (trendlines.length > 1) {
        // Sort by priority (support first), then by number of touches, then by distance from current price
        trendlines.sort((a, b) => {
            // First: Priority (support lines first)
            if (a.priority !== b.priority) return a.priority - b.priority;
            // Second: Number of touches (more touches = more significant)
            if (a.touches !== b.touches) return b.touches - a.touches;
            // Third: Closer to current price is more relevant
            return a.distanceFromCurrent - b.distanceFromCurrent;
        });
        
        // Return the best trendline (usually the support line)
        return [trendlines[0]];
    }
    
    return trendlines;
}

// Count how many times price touched/near a trendline
function countTrendlineTouches(data, point1, point2, type) {
    if (!data || data.length === 0) return 0;
    
    let touches = 0;
    const tolerance = 0.01; // 1% tolerance
    
    // Calculate trendline equation: y = mx + b
    const time1 = point1.time;
    const time2 = point2.time;
    const price1 = point1.price;
    const price2 = point2.price;
    
    if (time2 === time1) return 0;
    
    const slope = (price2 - price1) / (time2 - time1);
    const intercept = price1 - slope * time1;
    
    // Check each candle to see if it's near the trendline
    data.forEach(candle => {
        if (!candle || !candle.time) return;
        
        const expectedPrice = slope * candle.time + intercept;
        let candlePrice;
        
        if (type === 'support') {
            candlePrice = candle.low; // Check if low touched the support line
        } else {
            candlePrice = candle.high; // Check if high touched the resistance line
        }
        
        if (candlePrice && expectedPrice) {
            const priceDiff = Math.abs(candlePrice - expectedPrice);
            const percentDiff = priceDiff / expectedPrice;
            
            if (percentDiff <= tolerance) {
                touches++;
            }
        }
    });
    
    return touches;
}

// Detect higher lows (for uptrend)
function detectHigherLows(data, lookback = 10) {
    const lows = [];
    
    if (!data || data.length < lookback * 2) return [];
    
    for (let i = lookback; i < data.length - lookback; i++) {
        const currentLow = data[i].low;
        let isLocalMin = true;
        
        for (let j = i - lookback; j <= i + lookback; j++) {
            if (j !== i && data[j] && data[j].low < currentLow) {
                isLocalMin = false;
                break;
            }
        }
        
        if (isLocalMin) {
            lows.push({ time: data[i].time, price: currentLow });
        }
    }
    
    // Filter to only include higher lows
    const higherLows = [];
    if (lows.length === 0) return [];
    
    let lastLow = lows[0];
    higherLows.push(lastLow);
    
    for (let i = 1; i < lows.length; i++) {
        if (lows[i].price > lastLow.price) {
            higherLows.push(lows[i]);
            lastLow = lows[i];
        }
    }
    
    return higherLows.length >= 2 ? higherLows : [];
}

// Detect lower highs (for downtrend)
function detectLowerHighs(data, lookback = 10) {
    const highs = [];
    
    if (!data || data.length < lookback * 2) return [];
    
    for (let i = lookback; i < data.length - lookback; i++) {
        const currentHigh = data[i].high;
        let isLocalMax = true;
        
        for (let j = i - lookback; j <= i + lookback; j++) {
            if (j !== i && data[j] && data[j].high > currentHigh) {
                isLocalMax = false;
                break;
            }
        }
        
        if (isLocalMax) {
            highs.push({ time: data[i].time, price: currentHigh });
        }
    }
    
    // Filter to only include lower highs
    const lowerHighs = [];
    if (highs.length === 0) return [];
    
    let lastHigh = highs[0];
    lowerHighs.push(lastHigh);
    
    for (let i = 1; i < highs.length; i++) {
        if (highs[i].price < lastHigh.price) {
            lowerHighs.push(highs[i]);
            lastHigh = highs[i];
        }
    }
    
    return lowerHighs.length >= 2 ? lowerHighs : [];
}

// Draw horizontal line automatically (support/resistance)
function drawAutoHorizontalLine(price, color, label, levelData) {
    if (!tradingChart || !chartData || chartData.length === 0) return;
    
    try {
        const times = chartData.map(item => item.time).filter(t => t != null && !isNaN(t));
        if (times.length === 0) return;
        
        const minTime = Math.min(...times);
        const maxTime = Math.max(...times);
        
        const lineData = [
            { time: minTime, value: price },
            { time: maxTime, value: price }
        ];
        
        const lineSeries = tradingChart.addLineSeries({
            color: color,
            lineWidth: 1,
            lineStyle: 2, // Dashed
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
            priceScaleId: 'right',
        });
        
        lineSeries.setData(lineData);
        
        const lineObj = { series: lineSeries, type: label.toLowerCase(), price: price, strength: levelData.strength };
        
        if (label === 'Support') {
            supportLines.push(lineObj);
        } else {
            resistanceLines.push(lineObj);
        }
    } catch (error) {
        console.error('Error drawing auto horizontal line:', error);
    }
}

// Draw trendline automatically
function drawAutoTrendline(point1, point2, type) {
    if (!tradingChart) return;
    
    try {
        const lineData = [
            { time: point1.time, value: point1.price },
            { time: point2.time, value: point2.price }
        ];
        
        // Sort by time
        lineData.sort((a, b) => a.time - b.time);
        
        // Use blue color for all trendlines (clean, professional look)
        const color = '#2962ff'; // Blue color matching screenshot
        
        const lineSeries = tradingChart.addLineSeries({
            color: color,
            lineWidth: 2,
            lineStyle: 0, // Solid
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
            priceScaleId: 'right',
        });
        
        lineSeries.setData(lineData);
        autoTrendLines.push({ series: lineSeries, type: type });
    } catch (error) {
        console.error('Error drawing auto trendline:', error);
    }
}

// Show toast message
function showMessage(message) {
    // Remove existing toast
    const existingToast = document.querySelector('.message-toast');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = 'message-toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

// =====================================================
// CANDLESTICK PATTERN DETECTION
// =====================================================

// Pattern definitions with detection logic
const PATTERNS = {
    doji: {
        name: 'Doji',
        emoji: '⭐',
        description: 'Indecision - Open ≈ Close',
        color: '#ffeb3b',
        detect: (candle, prevCandle) => {
            const bodySize = Math.abs(candle.close - candle.open);
            const totalRange = candle.high - candle.low;
            // Body is less than 10% of total range
            return totalRange > 0 && (bodySize / totalRange) < 0.1;
        }
    },
    hammer: {
        name: 'Hammer',
        emoji: '🔨',
        description: 'Bullish reversal signal',
        color: '#26a69a',
        detect: (candle, prevCandle) => {
            const bodySize = Math.abs(candle.close - candle.open);
            const totalRange = candle.high - candle.low;
            const bodyTop = Math.max(candle.open, candle.close);
            const bodyBottom = Math.min(candle.open, candle.close);
            const lowerWick = bodyBottom - candle.low;
            const upperWick = candle.high - bodyTop;
            
            // Lower wick at least 2x body, small upper wick, small body
            return totalRange > 0 && 
                   bodySize / totalRange < 0.3 &&
                   lowerWick > bodySize * 2 &&
                   upperWick < bodySize * 0.5;
        }
    },
    invertedHammer: {
        name: 'Inverted Hammer',
        emoji: '🔺',
        description: 'Potential bullish reversal',
        color: '#26a69a',
        detect: (candle, prevCandle) => {
            const bodySize = Math.abs(candle.close - candle.open);
            const totalRange = candle.high - candle.low;
            const bodyTop = Math.max(candle.open, candle.close);
            const bodyBottom = Math.min(candle.open, candle.close);
            const lowerWick = bodyBottom - candle.low;
            const upperWick = candle.high - bodyTop;
            
            // Upper wick at least 2x body, small lower wick, small body
            return totalRange > 0 && 
                   bodySize / totalRange < 0.3 &&
                   upperWick > bodySize * 2 &&
                   lowerWick < bodySize * 0.5;
        }
    },
    shootingStar: {
        name: 'Shooting Star',
        emoji: '⭐',
        description: 'Bearish reversal signal',
        color: '#ef5350',
        detect: (candle, prevCandle) => {
            const bodySize = Math.abs(candle.close - candle.open);
            const totalRange = candle.high - candle.low;
            const bodyTop = Math.max(candle.open, candle.close);
            const bodyBottom = Math.min(candle.open, candle.close);
            const lowerWick = bodyBottom - candle.low;
            const upperWick = candle.high - bodyTop;
            
            // Upper wick at least 2x body, small lower wick, bearish context (close < open preferred)
            return totalRange > 0 && 
                   bodySize / totalRange < 0.3 &&
                   upperWick > bodySize * 2 &&
                   lowerWick < bodySize * 0.5 &&
                   candle.close <= candle.open; // Bearish or neutral
        }
    },
    bullishEngulfing: {
        name: 'Bullish Engulfing',
        emoji: '📈',
        description: 'Strong bullish reversal',
        color: '#26a69a',
        detect: (candle, prevCandle) => {
            if (!prevCandle) return false;
            
            const prevIsBearish = prevCandle.close < prevCandle.open;
            const currIsBullish = candle.close > candle.open;
            const currEngulfs = candle.open < prevCandle.close && candle.close > prevCandle.open;
            
            return prevIsBearish && currIsBullish && currEngulfs;
        }
    },
    bearishEngulfing: {
        name: 'Bearish Engulfing',
        emoji: '📉',
        description: 'Strong bearish reversal',
        color: '#ef5350',
        detect: (candle, prevCandle) => {
            if (!prevCandle) return false;
            
            const prevIsBullish = prevCandle.close > prevCandle.open;
            const currIsBearish = candle.close < candle.open;
            const currEngulfs = candle.open > prevCandle.close && candle.close < prevCandle.open;
            
            return prevIsBullish && currIsBearish && currEngulfs;
        }
    },
    morningStar: {
        name: 'Morning Star',
        emoji: '🌅',
        description: '3-candle bullish reversal',
        color: '#26a69a',
        detect: (candle, prevCandle, prev2Candle) => {
            if (!prevCandle || !prev2Candle) return false;
            
            // First candle: bearish with significant body
            const first = prev2Candle;
            const second = prevCandle;
            const third = candle;
            
            const firstIsBearish = first.close < first.open;
            const firstBodySize = Math.abs(first.close - first.open);
            const firstRange = first.high - first.low;
            const firstHasBody = firstRange > 0 && (firstBodySize / firstRange) > 0.5;
            
            // Second candle: small body (star)
            const secondBodySize = Math.abs(second.close - second.open);
            const secondRange = second.high - second.low;
            const secondIsSmall = secondRange > 0 && (secondBodySize / secondRange) < 0.3;
            
            // Third candle: bullish with significant body
            const thirdIsBullish = third.close > third.open;
            const thirdBodySize = Math.abs(third.close - third.open);
            const thirdRange = third.high - third.low;
            const thirdHasBody = thirdRange > 0 && (thirdBodySize / thirdRange) > 0.5;
            
            // Third candle closes above midpoint of first candle
            const firstMidpoint = (first.open + first.close) / 2;
            const thirdClosesAboveMid = third.close > firstMidpoint;
            
            return firstIsBearish && firstHasBody && secondIsSmall && thirdIsBullish && thirdHasBody && thirdClosesAboveMid;
        }
    },
    eveningStar: {
        name: 'Evening Star',
        emoji: '🌙',
        description: '3-candle bearish reversal',
        color: '#ef5350',
        detect: (candle, prevCandle, prev2Candle) => {
            if (!prevCandle || !prev2Candle) return false;
            
            const first = prev2Candle;
            const second = prevCandle;
            const third = candle;
            
            // First candle: bullish with significant body
            const firstIsBullish = first.close > first.open;
            const firstBodySize = Math.abs(first.close - first.open);
            const firstRange = first.high - first.low;
            const firstHasBody = firstRange > 0 && (firstBodySize / firstRange) > 0.5;
            
            // Second candle: small body (star)
            const secondBodySize = Math.abs(second.close - second.open);
            const secondRange = second.high - second.low;
            const secondIsSmall = secondRange > 0 && (secondBodySize / secondRange) < 0.3;
            
            // Third candle: bearish with significant body
            const thirdIsBearish = third.close < third.open;
            const thirdBodySize = Math.abs(third.close - third.open);
            const thirdRange = third.high - third.low;
            const thirdHasBody = thirdRange > 0 && (thirdBodySize / thirdRange) > 0.5;
            
            // Third candle closes below midpoint of first candle
            const firstMidpoint = (first.open + first.close) / 2;
            const thirdClosesBelowMid = third.close < firstMidpoint;
            
            return firstIsBullish && firstHasBody && secondIsSmall && thirdIsBearish && thirdHasBody && thirdClosesBelowMid;
        }
    },
    spinningTop: {
        name: 'Spinning Top',
        emoji: '🔄',
        description: 'Indecision with equal wicks',
        color: '#ffeb3b',
        detect: (candle, prevCandle) => {
            const bodySize = Math.abs(candle.close - candle.open);
            const totalRange = candle.high - candle.low;
            const bodyTop = Math.max(candle.open, candle.close);
            const bodyBottom = Math.min(candle.open, candle.close);
            const lowerWick = bodyBottom - candle.low;
            const upperWick = candle.high - bodyTop;
            
            // Small body (not as small as doji), significant and roughly equal wicks
            const smallBody = totalRange > 0 && (bodySize / totalRange) > 0.1 && (bodySize / totalRange) < 0.35;
            const hasWicks = lowerWick > bodySize * 0.5 && upperWick > bodySize * 0.5;
            const wicksBalanced = Math.abs(upperWick - lowerWick) < totalRange * 0.3;
            
            return smallBody && hasWicks && wicksBalanced;
        }
    },
    marubozu: {
        name: 'Marubozu',
        emoji: '📊',
        description: 'Strong momentum candle',
        color: '#9c27b0',
        detect: (candle, prevCandle) => {
            const bodySize = Math.abs(candle.close - candle.open);
            const totalRange = candle.high - candle.low;
            const bodyTop = Math.max(candle.open, candle.close);
            const bodyBottom = Math.min(candle.open, candle.close);
            const lowerWick = bodyBottom - candle.low;
            const upperWick = candle.high - bodyTop;
            
            // Body is almost the entire range (>90%), minimal wicks
            return totalRange > 0 && 
                   (bodySize / totalRange) > 0.9 &&
                   lowerWick < totalRange * 0.05 &&
                   upperWick < totalRange * 0.05;
        }
    }
};

// Scan chart data for patterns
function scanForPatterns(patternType) {
    if (!chartData || chartData.length < 3) {
        showMessage('Not enough data to scan for patterns');
        return [];
    }
    
    const detectedPatterns = [];
    
    for (let i = 0; i < chartData.length; i++) {
        const candle = chartData[i];
        const prevCandle = i > 0 ? chartData[i - 1] : null;
        const prev2Candle = i > 1 ? chartData[i - 2] : null;
        
        if (patternType === 'all') {
            // Check all patterns
            for (const [key, pattern] of Object.entries(PATTERNS)) {
                if (pattern.detect(candle, prevCandle, prev2Candle)) {
                    detectedPatterns.push({
                        index: i,
                        time: candle.time,
                        price: candle.high,
                        patternKey: key,
                        pattern: pattern
                    });
                }
            }
        } else if (PATTERNS[patternType]) {
            const pattern = PATTERNS[patternType];
            if (pattern.detect(candle, prevCandle, prev2Candle)) {
                detectedPatterns.push({
                    index: i,
                    time: candle.time,
                    price: candle.high,
                    patternKey: patternType,
                    pattern: pattern
                });
            }
        }
    }
    
    return detectedPatterns;
}

// Display pattern markers on the chart
function displayPatternMarkers(patterns) {
    clearPatternMarkers();
    
    if (!candlestickSeries || patterns.length === 0) return;
    
    // Create markers for the candlestick series
    const markers = patterns.map(p => ({
        time: p.time,
        position: 'aboveBar',
        color: p.pattern.color,
        shape: 'circle',
        text: p.pattern.emoji,
        size: 2
    }));
    
    try {
        candlestickSeries.setMarkers(markers);
        patternMarkers = patterns;
    } catch (error) {
        console.error('Error setting markers:', error);
    }
}

// Clear pattern markers
function clearPatternMarkers() {
    if (candlestickSeries) {
        try {
            candlestickSeries.setMarkers([]);
        } catch (e) {}
    }
    patternMarkers = [];
    currentPattern = null;
    updatePatternStatus(null, 0);
}

// Handle pattern selection change
function handlePatternChange(value) {
    currentPattern = value;
    
    if (!value || value === '') {
        clearPatternMarkers();
        showMessage('Pattern scanner disabled');
        return;
    }
    
    if (chartType !== 'candlestick') {
        showMessage('Switch to candlestick chart to scan patterns');
        return;
    }
    
    const patterns = scanForPatterns(value);
    displayPatternMarkers(patterns);
    
    const patternName = value === 'all' ? 'patterns' : PATTERNS[value]?.name || value;
    
    if (patterns.length === 0) {
        showMessage(`No ${patternName} found in this range`);
    } else {
        const uniquePatterns = new Set(patterns.map(p => p.patternKey));
        if (value === 'all') {
            showMessage(`Found ${patterns.length} patterns (${uniquePatterns.size} types)! 🎯`);
        } else {
            showMessage(`Found ${patterns.length} ${patternName} patterns! 🎯`);
        }
    }
    
    updatePatternStatus(value, patterns.length);
}

// Update pattern status display
function updatePatternStatus(patternType, count) {
    const statusEl = document.getElementById('patternStatus');
    if (!statusEl) return;
    
    if (!patternType || count === 0) {
        statusEl.style.display = 'none';
        return;
    }
    
    const patternName = patternType === 'all' ? 'All Patterns' : PATTERNS[patternType]?.name || patternType;
    const emoji = patternType === 'all' ? '🔍' : PATTERNS[patternType]?.emoji || '📊';
    
    statusEl.innerHTML = `${emoji} <strong>${count}</strong> ${patternName} found`;
    statusEl.style.display = 'inline-flex';
}

// =====================================================
// KEYBOARD SHORTCUTS
// =====================================================

function setupKeyboardShortcuts() {
    document.addEventListener('keydown', (event) => {
        // Escape to cancel drawing
        if (event.key === 'Escape') {
            if (isDrawing) {
                removePreviewLine();
                isDrawing = false;
                drawStartPoint = null;
                showMessage('Drawing cancelled');
            } else if (drawingMode) {
                disableDrawingMode();
                showMessage('Drawing mode disabled');
            }
        }
        
        // Delete key to remove last line
        if (event.key === 'Delete' || event.key === 'Backspace') {
            // Only if not in an input field
            if (document.activeElement.tagName !== 'INPUT') {
                removeLastLine();
            }
        }
    });
}

// Remove the last drawn line
function removeLastLine() {
    if (!tradingChart || trendLines.length === 0) return;
    
    const lastLine = trendLines.pop();
    try {
        if (lastLine.series) tradingChart.removeSeries(lastLine.series);
        showMessage('Last line removed');
    } catch (e) {}
}

// =====================================================
// INITIALIZATION
// =====================================================

document.addEventListener('DOMContentLoaded', function() {
    if (!getDOMElements()) {
        console.error('Failed to initialize DOM elements');
        return;
    }
    
    if (symbolInput) {
        symbolInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') fetchStockData();
        });
        symbolInput.focus();
    }
    
    if (searchBtn) {
        searchBtn.addEventListener('click', function(e) {
            e.preventDefault();
            fetchStockData();
        });
    }
    
    // Setup keyboard shortcuts
    setupKeyboardShortcuts();
    
    // Wait for chart library to load
    function checkLibrary() {
        if (typeof LightweightCharts !== 'undefined') {
            console.log('Chart library ready');
        } else {
            setTimeout(checkLibrary, 500);
        }
    }
    checkLibrary();
});

// Handle window resize
window.addEventListener('resize', function() {
    if (tradingChart) {
        const chartWrapper = document.getElementById('tradingChart').parentElement;
        if (chartWrapper) {
            tradingChart.resize(chartWrapper.clientWidth, chartWrapper.clientHeight);
        }
    }
});
