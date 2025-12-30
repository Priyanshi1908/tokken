// Shared Logic
// This file is used by both the browser app (index.html) and the CLI tests

function extractProvider(modelId) {
    const parts = modelId.split('/');
    if (parts.length > 1) {
        const provider = parts[0];
        // Note: tests.html implementation differs slightly from index.html (which has a map)
        // We stick to the implementation from tests.html as that is what we are converting,
        // unless we want to upgrade the tests to match the app.
        // tests.html: return provider.charAt(0).toUpperCase() + provider.slice(1).replace(/-/g, ' ');
        // index.html: has 'anthropic': 'Anthropic' map.
        // logic from tests.html:
        return provider.charAt(0).toUpperCase() + provider.slice(1).replace(/-/g, ' ');
    }
    return 'Unknown';
}

function formatCost(cost) {
    if (cost === 0) return '$0.00';
    if (cost < 0.01) return `$${cost.toFixed(4)}`;
    if (cost < 1) return `$${cost.toFixed(2)}`;
    if (cost < 100) return `$${cost.toFixed(2)}`;
    if (cost < 1000) return `$${cost.toFixed(1)}`;
    return `$${Math.round(cost).toLocaleString()}`;
}

function formatNumber(num) {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
}

function logScale(value, min, max) {
    const minLog = Math.log(min);
    const maxLog = Math.log(max);
    const scale = (maxLog - minLog) / 100;
    return Math.round(Math.exp(minLog + scale * value));
}

function reverseLogScale(value, min, max) {
    const minLog = Math.log(min);
    const maxLog = Math.log(max);
    const scale = (maxLog - minLog) / 100;
    return Math.round((Math.log(value) - minLog) / scale);
}

function calculateMonthlyCost(model, config) {
    const { inputTokens, outputTokens, requestsPerDay, cacheHitRate } = config;
    const requestsPerMonth = requestsPerDay * 30;

    const inputPrice = parseFloat(model.pricing.prompt) * 1_000_000;
    const outputPrice = parseFloat(model.pricing.completion) * 1_000_000;
    const cachePrice = model.pricing.input_cache_read
        ? parseFloat(model.pricing.input_cache_read) * 1_000_000
        : null;

    let inputCost;
    if (cachePrice && cacheHitRate > 0) {
        const cached = requestsPerMonth * (cacheHitRate / 100);
        const uncached = requestsPerMonth - cached;
        inputCost = (uncached * inputTokens * inputPrice / 1e6) +
            (cached * inputTokens * cachePrice / 1e6);
    } else {
        inputCost = requestsPerMonth * inputTokens * inputPrice / 1e6;
    }

    const outputCost = requestsPerMonth * outputTokens * outputPrice / 1e6;

    return { inputCost, outputCost, total: inputCost + outputCost };
}

function parseUrlParams(search) {
    const params = new URLSearchParams(search);
    return {
        inputTokens: params.get('in') ? parseInt(params.get('in')) : null,
        outputTokens: params.get('out') ? parseInt(params.get('out')) : null,
        requestsPerDay: params.get('req') ? parseInt(params.get('req')) : null,
        cacheHitRate: params.get('cache') ? parseInt(params.get('cache')) : null,
    };
}

function generateShareUrl(config, baseUrl = 'https://tokken.app') {
    const params = new URLSearchParams();
    params.set('in', config.inputTokens);
    params.set('out', config.outputTokens);
    params.set('req', config.requestsPerDay);
    params.set('cache', config.cacheHitRate);
    return `${baseUrl}?${params.toString()}`;
}

function calculateCostBreakdown(model, config, activePreset) {
    const ASSUMPTIONS = {
        chatbot: { systemPrompt: 200, ragContext: 0 },
        rag: { systemPrompt: 500, ragContext: 6000 },
        code: { systemPrompt: 2000, ragContext: 0 },
        analysis: { systemPrompt: 1000, ragContext: 0 },
        personal: { systemPrompt: 150, ragContext: 0 },
        default: { systemPrompt: 300, ragContext: 0 }
    };

    const preset = activePreset || 'default';
    const assumptions = ASSUMPTIONS[preset] || ASSUMPTIONS.default;

    const inputTokens = config.inputTokens;
    const outputTokens = config.outputTokens;

    const systemPromptTokens = Math.min(assumptions.systemPrompt, inputTokens * 0.8);
    const ragContextTokens = Math.min(assumptions.ragContext, Math.max(0, inputTokens - systemPromptTokens));
    const userInputTokens = Math.max(0, inputTokens - systemPromptTokens - ragContextTokens);

    const inputPrice = parseFloat(model.pricing.prompt) * 1_000_000;
    const outputPrice = parseFloat(model.pricing.completion) * 1_000_000;
    const requestsPerMonth = config.requestsPerDay * 30;

    const categories = [
        {
            name: 'System prompt',
            tokens: systemPromptTokens,
            cost: requestsPerMonth * systemPromptTokens * inputPrice / 1e6,
            color: '#8b5cf6'
        },
        {
            name: 'User input',
            tokens: userInputTokens,
            cost: requestsPerMonth * userInputTokens * inputPrice / 1e6,
            color: '#3b82f6'
        }
    ];

    if (ragContextTokens > 0) {
        categories.splice(1, 0, {
            name: 'Retrieved context',
            tokens: ragContextTokens,
            cost: requestsPerMonth * ragContextTokens * inputPrice / 1e6,
            color: '#f59e0b'
        });
    }

    categories.push({
        name: 'Model output',
        tokens: outputTokens,
        cost: requestsPerMonth * outputTokens * outputPrice / 1e6,
        color: '#10b981'
    });

    const totalCost = categories.reduce((sum, c) => sum + c.cost, 0);

    return {
        categories: categories.map(c => ({
            ...c,
            percentage: totalCost > 0 ? (c.cost / totalCost) * 100 : 0
        })),
        totalCost,
        preset,
        assumptions: {
            systemPromptTokens: Math.round(systemPromptTokens),
            ragContextTokens: Math.round(ragContextTokens),
            userInputTokens: Math.round(userInputTokens)
        }
    };
}

// Export for Node.js (Tests)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        extractProvider,
        formatCost,
        formatNumber,
        logScale,
        reverseLogScale,
        calculateMonthlyCost,
        parseUrlParams,
        generateShareUrl,
        calculateCostBreakdown
    };
}
