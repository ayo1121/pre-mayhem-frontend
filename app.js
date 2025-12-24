/**
 * Pre-Mayhem Dashboard - Frontend Application
 * Connects to the bot's status API and displays live countdown timers
 */

// ═══════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════

const CONFIG = {
    // Replace with your Railway app URL (e.g., https://your-app.railway.app)
    API_URL: 'https://pre-mayhem-production.up.railway.app',
    POLL_INTERVAL: 5000, // Poll every 5 seconds
    SOLSCAN_TX_URL: 'https://solscan.io/tx/',
};

// ═══════════════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════════════

let state = {
    connected: false,
    lastStatus: null,
    countdownInterval: null,
};

// ═══════════════════════════════════════════════════════════════════════════
// DOM ELEMENTS
// ═══════════════════════════════════════════════════════════════════════════

const elements = {
    statusBadge: document.getElementById('statusBadge'),

    // Buy countdown
    buyHours: document.getElementById('buyHours'),
    buyMinutes: document.getElementById('buyMinutes'),
    buySeconds: document.getElementById('buySeconds'),
    buyInterval: document.getElementById('buyInterval'),
    buyProgressBar: document.getElementById('buyProgressBar'),
    buyPercent: document.getElementById('buyPercent'),
    buyStatus: document.getElementById('buyStatus'),
    lastBuyTx: document.getElementById('lastBuyTx'),

    // Reward countdown
    rewardHours: document.getElementById('rewardHours'),
    rewardMinutes: document.getElementById('rewardMinutes'),
    rewardSeconds: document.getElementById('rewardSeconds'),
    rewardInterval: document.getElementById('rewardInterval'),
    rewardProgressBar: document.getElementById('rewardProgressBar'),
    rewardPercent: document.getElementById('rewardPercent'),
    rewardStatus: document.getElementById('rewardStatus'),
    lastRewardTx: document.getElementById('lastRewardTx'),

    // Alerts
    dryRunAlert: document.getElementById('dryRunAlert'),
    safeModeAlert: document.getElementById('safeModeAlert'),
    safeModeReason: document.getElementById('safeModeReason'),

    // Footer
    lastUpdate: document.getElementById('lastUpdate'),
};

// ═══════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Format seconds to HH:MM:SS display
 */
function formatTime(totalSeconds) {
    if (totalSeconds <= 0) {
        return { hours: '00', minutes: '00', seconds: '00' };
    }

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = Math.floor(totalSeconds % 60);

    return {
        hours: String(hours).padStart(2, '0'),
        minutes: String(minutes).padStart(2, '0'),
        seconds: String(seconds).padStart(2, '0'),
    };
}

/**
 * Format interval seconds to human readable
 */
function formatInterval(seconds) {
    if (seconds >= 3600) {
        const hours = seconds / 3600;
        return `Every ${hours}h`;
    }
    return `Every ${seconds / 60}m`;
}

/**
 * Calculate progress percentage
 */
function calculateProgress(lastTs, intervalSeconds, now) {
    if (!lastTs) return 0;

    const elapsed = now - lastTs;
    const progress = Math.min(100, (elapsed / intervalSeconds) * 100);
    return Math.max(0, progress);
}

/**
 * Update progress ring
 */
function updateProgressRing(element, percent) {
    const circumference = 2 * Math.PI * 45; // r=45
    const offset = circumference - (percent / 100) * circumference;
    element.style.strokeDashoffset = offset;
}

/**
 * Format relative time
 */
function formatRelativeTime(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);

    if (diffSec < 5) return 'just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    return date.toLocaleTimeString();
}

// ═══════════════════════════════════════════════════════════════════════════
// API FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Fetch status from the bot API
 */
async function fetchStatus() {
    try {
        const response = await fetch(`${CONFIG.API_URL}/status`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Failed to fetch status:', error);
        return null;
    }
}

// ═══════════════════════════════════════════════════════════════════════════
// UI UPDATE FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Update connection status badge
 */
function updateConnectionStatus(online) {
    state.connected = online;

    elements.statusBadge.className = `status-badge ${online ? 'online' : 'offline'}`;
    elements.statusBadge.querySelector('.status-text').textContent = online ? 'Online' : 'Offline';
}

/**
 * Update countdown display
 */
function updateCountdown(type, secondsRemaining, inProgress) {
    const time = formatTime(secondsRemaining);

    if (type === 'buy') {
        elements.buyHours.textContent = time.hours;
        elements.buyMinutes.textContent = time.minutes;
        elements.buySeconds.textContent = time.seconds;

        // Update status indicator
        if (inProgress) {
            elements.buyStatus.className = 'status-indicator in-progress';
            elements.buyStatus.querySelector('span:last-child').textContent = 'Executing...';
        } else if (secondsRemaining <= 0) {
            elements.buyStatus.className = 'status-indicator active';
            elements.buyStatus.querySelector('span:last-child').textContent = 'Ready';
        } else {
            elements.buyStatus.className = 'status-indicator';
            elements.buyStatus.querySelector('span:last-child').textContent = 'Waiting';
        }
    } else {
        elements.rewardHours.textContent = time.hours;
        elements.rewardMinutes.textContent = time.minutes;
        elements.rewardSeconds.textContent = time.seconds;

        if (inProgress) {
            elements.rewardStatus.className = 'status-indicator in-progress';
            elements.rewardStatus.querySelector('span:last-child').textContent = 'Executing...';
        } else if (secondsRemaining <= 0) {
            elements.rewardStatus.className = 'status-indicator active';
            elements.rewardStatus.querySelector('span:last-child').textContent = 'Ready';
        } else {
            elements.rewardStatus.className = 'status-indicator';
            elements.rewardStatus.querySelector('span:last-child').textContent = 'Waiting';
        }
    }
}

/**
 * Update transaction links
 */
function updateTxLinks(lastBuyTx, lastRewardTxs) {
    if (lastBuyTx) {
        elements.lastBuyTx.href = `${CONFIG.SOLSCAN_TX_URL}${lastBuyTx}`;
        elements.lastBuyTx.classList.remove('hidden');
    } else {
        elements.lastBuyTx.classList.add('hidden');
    }

    if (lastRewardTxs && lastRewardTxs.length > 0) {
        elements.lastRewardTx.href = `${CONFIG.SOLSCAN_TX_URL}${lastRewardTxs[0]}`;
        elements.lastRewardTx.classList.remove('hidden');
    } else {
        elements.lastRewardTx.classList.add('hidden');
    }
}

/**
 * Update alerts
 */
function updateAlerts(dryRun, safeMode, safeModeReason) {
    elements.dryRunAlert.style.display = dryRun ? 'flex' : 'none';

    if (safeMode) {
        elements.safeModeAlert.style.display = 'flex';
        elements.safeModeReason.textContent = safeModeReason || 'Bot is in safe mode';
    } else {
        elements.safeModeAlert.style.display = 'none';
    }
}

/**
 * Full UI update from status response
 */
function updateUI(status) {
    if (!status) {
        updateConnectionStatus(false);
        return;
    }

    state.lastStatus = status;
    updateConnectionStatus(status.botOnline);

    // Update intervals
    elements.buyInterval.textContent = formatInterval(status.buyIntervalSeconds);
    elements.rewardInterval.textContent = formatInterval(status.rewardIntervalSeconds);

    // Calculate time remaining
    const now = Math.floor(Date.now() / 1000);

    const buyRemaining = status.nextBuyTs ? status.nextBuyTs - now : 0;
    const rewardRemaining = status.nextRewardTs ? status.nextRewardTs - now : 0;

    // Calculate progress
    const buyProgress = calculateProgress(status.lastBuyTs, status.buyIntervalSeconds, now);
    const rewardProgress = calculateProgress(status.lastRewardTs, status.rewardIntervalSeconds, now);

    // Update progress rings
    updateProgressRing(elements.buyProgressBar, buyProgress);
    updateProgressRing(elements.rewardProgressBar, rewardProgress);
    elements.buyPercent.textContent = `${Math.round(buyProgress)}%`;
    elements.rewardPercent.textContent = `${Math.round(rewardProgress)}%`;

    // Update countdowns
    updateCountdown('buy', buyRemaining, status.buyInProgress);
    updateCountdown('reward', rewardRemaining, status.rewardInProgress);

    // Update tx links
    updateTxLinks(status.lastBuyTx, status.lastRewardTxs);

    // Update alerts
    updateAlerts(status.dryRun, status.safeMode, status.safeModeReason);

    // Update last update time
    elements.lastUpdate.textContent = formatRelativeTime(new Date());
}

/**
 * Tick countdowns locally between API polls
 */
function tickCountdowns() {
    if (!state.lastStatus) return;

    const now = Math.floor(Date.now() / 1000);

    const buyRemaining = state.lastStatus.nextBuyTs ? state.lastStatus.nextBuyTs - now : 0;
    const rewardRemaining = state.lastStatus.nextRewardTs ? state.lastStatus.nextRewardTs - now : 0;

    // Update countdown displays
    const buyTime = formatTime(buyRemaining);
    elements.buyHours.textContent = buyTime.hours;
    elements.buyMinutes.textContent = buyTime.minutes;
    elements.buySeconds.textContent = buyTime.seconds;

    const rewardTime = formatTime(rewardRemaining);
    elements.rewardHours.textContent = rewardTime.hours;
    elements.rewardMinutes.textContent = rewardTime.minutes;
    elements.rewardSeconds.textContent = rewardTime.seconds;

    // Update progress
    const buyProgress = calculateProgress(state.lastStatus.lastBuyTs, state.lastStatus.buyIntervalSeconds, now);
    const rewardProgress = calculateProgress(state.lastStatus.lastRewardTs, state.lastStatus.rewardIntervalSeconds, now);

    updateProgressRing(elements.buyProgressBar, buyProgress);
    updateProgressRing(elements.rewardProgressBar, rewardProgress);
    elements.buyPercent.textContent = `${Math.round(buyProgress)}%`;
    elements.rewardPercent.textContent = `${Math.round(rewardProgress)}%`;
}

// ═══════════════════════════════════════════════════════════════════════════
// INITIALIZATION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Poll the API periodically
 */
async function pollStatus() {
    const status = await fetchStatus();
    updateUI(status);
}

/**
 * Initialize the application
 */
async function init() {
    console.log('Pre-Mayhem Dashboard initializing...');
    console.log(`API URL: ${CONFIG.API_URL}`);

    // Initial fetch
    await pollStatus();

    // Start countdown ticker (every second)
    setInterval(tickCountdowns, 1000);

    // Start API polling
    setInterval(pollStatus, CONFIG.POLL_INTERVAL);

    console.log('Dashboard initialized successfully');
}

// Start the app
document.addEventListener('DOMContentLoaded', init);
