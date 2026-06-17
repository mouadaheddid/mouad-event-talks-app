document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = refreshBtn.querySelector('.refresh-icon');
    const searchInput = document.getElementById('search-input');
    const clearSearch = document.getElementById('clear-search');
    const filterChips = document.getElementById('filter-chips');
    const feedContent = document.getElementById('feed-content');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const retryBtn = document.getElementById('retry-btn');
    const emptyState = document.getElementById('empty-state');
    
    // Stats Elements
    const statTotal = document.getElementById('stat-total');
    const statFeatures = document.getElementById('stat-features');
    const statAnnouncements = document.getElementById('stat-announcements');
    const statBreaking = document.getElementById('stat-breaking');

    // State
    let releases = [];
    let activeCategory = 'all';
    let searchQuery = '';

    // Initialize
    fetchReleases();

    // Event Listeners
    refreshBtn.addEventListener('click', fetchReleases);
    retryBtn.addEventListener('click', fetchReleases);
    
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearch.style.display = searchQuery ? 'block' : 'none';
        filterAndRender();
    });

    clearSearch.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearch.style.display = 'none';
        searchInput.focus();
        filterAndRender();
    });

    filterChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.chip');
        if (!chip) return;

        // Update active class
        filterChips.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        activeCategory = chip.dataset.category;
        filterAndRender();
    });

    // Fetch releases from the Flask backend
    async function fetchReleases() {
        setLoading(true);
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;

        try {
            const response = await fetch('/api/releases');
            const result = await response.json();

            if (result.success) {
                releases = result.data;
                updateStats(releases);
                filterAndRender();
                setError(false);
            } else {
                setError(true, result.error || 'Unknown error occurred.');
            }
        } catch (err) {
            setError(true, 'Failed to fetch release notes from the server. Make sure the Flask server is running.');
            console.error(err);
        } finally {
            setLoading(false);
            refreshIcon.classList.remove('spinning');
            refreshBtn.disabled = false;
        }
    }

    // Update the Stats Bar
    function updateStats(data) {
        statTotal.textContent = data.length;
        
        const features = data.filter(r => r.category === 'Feature').length;
        statFeatures.textContent = features;

        const announcements = data.filter(r => r.category === 'Announcement').length;
        statAnnouncements.textContent = announcements;

        const breakingOrIssues = data.filter(r => r.category === 'Breaking' || r.category === 'Issue').length;
        statBreaking.textContent = breakingOrIssues;
    }

    // Filter and Render Cards
    function filterAndRender() {
        // Filter by Category
        let filtered = releases;
        if (activeCategory !== 'all') {
            filtered = filtered.filter(r => r.category.toLowerCase() === activeCategory.toLowerCase());
        }

        // Filter by Search Query
        if (searchQuery) {
            filtered = filtered.filter(r => {
                const textContent = stripHtml(r.content).toLowerCase();
                return r.date.toLowerCase().includes(searchQuery) ||
                       r.category.toLowerCase().includes(searchQuery) ||
                       textContent.includes(searchQuery);
            });
        }

        // Render Cards
        renderCards(filtered);
    }

    // Render cards to DOM
    function renderCards(items) {
        feedContent.innerHTML = '';

        if (items.length === 0) {
            emptyState.style.display = 'flex';
            feedContent.style.display = 'none';
            return;
        }

        emptyState.style.display = 'none';
        feedContent.style.display = 'flex';

        items.forEach(item => {
            const card = document.createElement('article');
            card.className = 'release-card card';
            
            // Format category badge class
            const badgeClass = `badge-${item.category.toLowerCase().replace(/\s+/g, '-')}`;
            
            // Build Tweet intent URL
            const tweetUrl = getTweetUrl(item);
            
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-meta">
                        <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2005/svg">
                            <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M16 2v4M8 2v4M3 10h18" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                        <span>${item.date}</span>
                    </div>
                    <span class="badge ${badgeClass}">${item.category}</span>
                </div>
                <div class="card-content">
                    ${item.content}
                </div>
                <div class="card-footer">
                    <a href="${tweetUrl}" target="_blank" rel="noopener noreferrer" class="tweet-link" title="Tweet about this update">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/>
                        </svg>
                        <span>Tweet</span>
                    </a>
                    ${item.link ? `
                    <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="source-link">
                        <span>Official Notes</span>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>
                        </svg>
                    </a>
                    ` : ''}
                </div>
            `;
            
            feedContent.appendChild(card);
        });
    }

    // Generate Twitter share URL
    function getTweetUrl(item) {
        const cleanContent = stripHtml(item.content).replace(/\s+/g, ' ').trim();
        const prefix = `BigQuery [${item.category}] (${item.date}): `;
        
        // Max characters for Twitter text = 280 - 23 (for URL) - 1 (for space) = 256.
        // We'll limit the text snippet length to leave room for the prefix.
        const maxTextLen = 250 - prefix.length;
        let snippet = cleanContent;
        if (snippet.length > maxTextLen) {
            snippet = snippet.substring(0, maxTextLen - 3) + '...';
        }
        
        const text = `${prefix}${snippet}`;
        const url = item.link || 'https://cloud.google.com/bigquery/docs/release-notes';
        return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    }

    // Helper functions
    function setLoading(isLoading) {
        loadingState.style.display = isLoading ? 'flex' : 'none';
        if (isLoading) {
            feedContent.style.display = 'none';
            emptyState.style.display = 'none';
            errorState.style.display = 'none';
        }
    }

    function setError(isError, msg = '') {
        errorState.style.display = isError ? 'flex' : 'none';
        if (isError) {
            errorMessage.textContent = msg;
            feedContent.style.display = 'none';
            emptyState.style.display = 'none';
            loadingState.style.display = 'none';
        }
    }

    function stripHtml(html) {
        const tmp = document.createElement('DIV');
        tmp.innerHTML = html;
        return tmp.textContent || tmp.innerText || '';
    }
});
