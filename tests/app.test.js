
const {
    extractProvider,
    formatCost,
    formatNumber,
    logScale,
    reverseLogScale,
    calculateMonthlyCost,
    parseUrlParams,
    generateShareUrl,
    calculateCostBreakdown
} = require('../src/lib.js');

// Helper to match tests.html assertion style
function assertClose(actual, expected, tolerance) {
    const diff = Math.abs(actual - expected);
    if (diff > tolerance) {
        throw new Error(`Expected ${expected} ± ${tolerance}, got ${actual}`);
    }
}

describe('Cost Calculation', () => {
    test('Basic cost calculation with no cache', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: null }
        };
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };
        const result = calculateMonthlyCost(model, config);

        assertClose(result.inputCost, 9, 0.01);
        assertClose(result.outputCost, 22.5, 0.01);
        assertClose(result.total, 31.5, 0.01);
    });

    test('Cost calculation with 80% cache hit rate', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: "0.0000003" }
        };
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 80 };
        const result = calculateMonthlyCost(model, config);

        assertClose(result.inputCost, 2.52, 0.01);
        assertClose(result.outputCost, 22.5, 0.01);
        assertClose(result.total, 25.02, 0.01);
    });

    test('Zero requests equals zero cost', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: null }
        };
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 0, cacheHitRate: 0 };
        const result = calculateMonthlyCost(model, config);

        expect(result.inputCost).toBe(0);
        expect(result.outputCost).toBe(0);
        expect(result.total).toBe(0);
    });

    test('Models without cache pricing ignore cache rate', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: null }
        };
        const config1 = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };
        const config2 = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 80 };

        const result1 = calculateMonthlyCost(model, config1);
        const result2 = calculateMonthlyCost(model, config2);

        expect(result1.total).toBe(result2.total);
    });

    test('Free model costs $0', () => {
        const model = {
            pricing: { prompt: "0", completion: "0", input_cache_read: null }
        };
        const config = { inputTokens: 10000, outputTokens: 5000, requestsPerDay: 1000, cacheHitRate: 0 };
        const result = calculateMonthlyCost(model, config);

        expect(result.total).toBe(0);
    });

    test('High volume calculation (enterprise scale)', () => {
        const model = {
            pricing: { prompt: "0.000015", completion: "0.000075", input_cache_read: null }
        };
        const config = { inputTokens: 50000, outputTokens: 10000, requestsPerDay: 100000, cacheHitRate: 0 };
        const result = calculateMonthlyCost(model, config);

        assertClose(result.total, 4500000, 1);
    });
});

describe('Data Parsing', () => {
    test('Extracts provider from model ID (anthropic/claude)', () => {
        expect(extractProvider('anthropic/claude-sonnet-4')).toBe('Anthropic');
    });

    test('Extracts provider from model ID (openai/gpt)', () => {
        expect(extractProvider('openai/gpt-4o')).toBe('Openai');
    });

    test('Extracts provider from model ID (meta-llama)', () => {
        expect(extractProvider('meta-llama/llama-3.3-70b-instruct')).toBe('Meta llama');
    });

    test('Handles model ID without provider', () => {
        expect(extractProvider('just-a-model')).toBe('Unknown');
    });

    test('Handles empty model ID', () => {
        expect(extractProvider('')).toBe('Unknown');
    });
});

describe('Sorting', () => {
    test('Models are sorted by cost ascending', () => {
        const models = [
            { id: 'a', pricing: { prompt: "0.00001", completion: "0.00005", input_cache_read: null } },
            { id: 'b', pricing: { prompt: "0.000001", completion: "0.000005", input_cache_read: null } },
            { id: 'c', pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: null } },
        ];
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };

        const sorted = models
            .map(m => ({ model: m, cost: calculateMonthlyCost(m, config) }))
            .sort((a, b) => a.cost.total - b.cost.total);

        expect(sorted[0].model.id).toBe('b');
        expect(sorted[1].model.id).toBe('c');
        expect(sorted[2].model.id).toBe('a');
    });

    test('Ranking numbers are correct', () => {
        const models = [
            { id: 'a', pricing: { prompt: "0.00001", completion: "0.00005", input_cache_read: null } },
            { id: 'b', pricing: { prompt: "0.000001", completion: "0.000005", input_cache_read: null } },
            { id: 'c', pricing: { prompt: "0.000003", completion: "0.000015", input_cache_read: null } },
        ];
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };

        const sorted = models
            .map(m => ({ model: m, cost: calculateMonthlyCost(m, config) }))
            .sort((a, b) => a.cost.total - b.cost.total)
            .map((item, index) => ({ ...item, rank: index + 1 }));

        expect(sorted[0].rank).toBe(1);
        expect(sorted[1].rank).toBe(2);
        expect(sorted[2].rank).toBe(3);
    });
});

describe('URL Sharing', () => {
    test('Generates valid URL with all params', () => {
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 50 };
        const url = generateShareUrl(config);

        expect(url).toContain('in=1000');
        expect(url).toContain('out=500');
        expect(url).toContain('req=100');
        expect(url).toContain('cache=50');
    });

    test('Parses URL params back to config', () => {
        const search = '?in=2000&out=1000&req=500&cache=75';
        const config = parseUrlParams(search);

        expect(config.inputTokens).toBe(2000);
        expect(config.outputTokens).toBe(1000);
        expect(config.requestsPerDay).toBe(500);
        expect(config.cacheHitRate).toBe(75);
    });

    test('Handles missing URL params gracefully', () => {
        const search = '?in=2000';
        const config = parseUrlParams(search);

        expect(config.inputTokens).toBe(2000);
        expect(config.outputTokens).toBe(null);
        expect(config.requestsPerDay).toBe(null);
        expect(config.cacheHitRate).toBe(null);
    });

    test('Handles empty URL params', () => {
        const config = parseUrlParams('');

        expect(config.inputTokens).toBe(null);
        expect(config.outputTokens).toBe(null);
        expect(config.requestsPerDay).toBe(null);
        expect(config.cacheHitRate).toBe(null);
    });

    test('Round-trip: generate then parse', () => {
        const original = { inputTokens: 5000, outputTokens: 2500, requestsPerDay: 1000, cacheHitRate: 30 };
        const url = generateShareUrl(original);
        const parsed = parseUrlParams(url.split('?')[1]);

        expect(parsed.inputTokens).toBe(original.inputTokens);
        expect(parsed.outputTokens).toBe(original.outputTokens);
        expect(parsed.requestsPerDay).toBe(original.requestsPerDay);
        expect(parsed.cacheHitRate).toBe(original.cacheHitRate);
    });
});

describe('Edge Cases', () => {
    test('Very large numbers do not break formatting', () => {
        const formatted = formatCost(4500000);
        const hasFormat = formatted.includes('4,500,000') || formatted.includes('4500000');
        expect(hasFormat).toBe(true);
    });

    test('Very small costs display correctly', () => {
        const formatted = formatCost(0.0123);
        expect(formatted).toBe('$0.01');
    });

    test('Extremely small costs show 4 decimal places', () => {
        const formatted = formatCost(0.0001);
        expect(formatted).toBe('$0.0001');
    });

    test('Zero cost displays as $0.00', () => {
        const formatted = formatCost(0);
        expect(formatted).toBe('$0.00');
    });

    test('Format number: thousands', () => {
        expect(formatNumber(5000)).toBe('5.0K');
    });

    test('Format number: millions', () => {
        expect(formatNumber(2500000)).toBe('2.5M');
    });

    test('Format number: small', () => {
        expect(formatNumber(500)).toBe('500');
    });

    test('Log scale: min value', () => {
        const result = logScale(0, 100, 100000);
        expect(result).toBe(100);
    });

    test('Log scale: max value', () => {
        const result = logScale(100, 100, 100000);
        expect(result).toBe(100000);
    });

    test('Log scale: middle value', () => {
        const result = logScale(50, 100, 100000);
        assertClose(result, 3162, 50);
    });

    test('Reverse log scale round-trip', () => {
        const original = 5000;
        const slider = reverseLogScale(original, 100, 100000);
        const back = logScale(slider, 100, 100000);
        assertClose(back, original, 200);
    });
});

describe('Cost Attribution Breakdown', () => {
    test('Breakdown without RAG shows 3 categories', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015" }
        };
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };
        const breakdown = calculateCostBreakdown(model, config, 'chatbot');

        expect(breakdown.categories.length).toBe(3);
        expect(breakdown.categories.every(c => c.name !== 'Retrieved context')).toBe(true);
    });

    test('Breakdown with RAG preset shows 4 categories', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015" }
        };
        const config = { inputTokens: 8000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };
        const breakdown = calculateCostBreakdown(model, config, 'rag');

        expect(breakdown.categories.length).toBe(4);
        expect(breakdown.categories.some(c => c.name === 'Retrieved context')).toBe(true);
    });

    test('Percentages sum to 100%', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015" }
        };
        const config = { inputTokens: 2000, outputTokens: 1000, requestsPerDay: 100, cacheHitRate: 0 };
        const breakdown = calculateCostBreakdown(model, config, 'code');

        const sum = breakdown.categories.reduce((s, c) => s + c.percentage, 0);
        assertClose(sum, 100, 0.01);
    });

    test('Zero cost model returns zero total', () => {
        const model = {
            pricing: { prompt: "0", completion: "0" }
        };
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };
        const breakdown = calculateCostBreakdown(model, config, 'chatbot');

        expect(breakdown.totalCost).toBe(0);
    });

    test('Default preset works when no preset specified', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015" }
        };
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };
        const breakdown = calculateCostBreakdown(model, config, null);

        expect(breakdown.preset).toBe('default');
        expect(breakdown.categories.length).toBe(3);
    });

    test('System prompt tokens capped at 80% of input', () => {
        const model = {
            pricing: { prompt: "0.000003", completion: "0.000015" }
        };
        const config = { inputTokens: 1000, outputTokens: 500, requestsPerDay: 100, cacheHitRate: 0 };
        const breakdown = calculateCostBreakdown(model, config, 'code');

        assertClose(breakdown.assumptions.systemPromptTokens, 800, 1);
    });
});
