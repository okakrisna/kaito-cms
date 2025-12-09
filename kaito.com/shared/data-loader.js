/**
 * Kaito Wedding - Dynamic Data Loader
 * Fetches project data from API and populates template elements
 * 
 * Usage in templates:
 * - data-field="fieldName" → set textContent
 * - data-field-bg="fieldName" → set background-image
 * - data-field-src="fieldName" → set img src
 * - data-field-href="fieldName" → set anchor href
 * - data-field-iframe="fieldName" → set iframe src
 * - data-field-html="fieldName" → set innerHTML (for paragraphs)
 * - data-guest-name → populate with guest name from URL
 */

(function () {
    'use strict';

    const API_BASE = '/api';

    // Get slug from URL
    function getSlugFromUrl() {
        const params = new URLSearchParams(window.location.search);
        return params.get('slug');
    }

    // Get guest name from URL
    function getGuestName() {
        const params = new URLSearchParams(window.location.search);
        return params.get('to') || params.get('guest') || 'Tamu Undangan';
    }

    // Fetch project data
    async function fetchProjectData(slug) {
        try {
            const response = await fetch(`${API_BASE}/projects?slug=${encodeURIComponent(slug)}`);
            if (!response.ok) throw new Error('Not found');
            return await response.json();
        } catch (error) {
            console.error('Error fetching project:', error);
            return null;
        }
    }

    // Get value with fallback
    function getValue(data, field) {
        if (data[field] !== undefined && data[field] !== null && data[field] !== '') {
            return data[field];
        }
        return null;
    }

    // Populate text content
    function populateText(data) {
        document.querySelectorAll('[data-field]').forEach(el => {
            const field = el.getAttribute('data-field');
            const value = getValue(data, field);
            if (value) el.textContent = value;
        });
    }

    // Populate HTML content
    function populateHtml(data) {
        document.querySelectorAll('[data-field-html]').forEach(el => {
            const field = el.getAttribute('data-field-html');
            const value = getValue(data, field);
            if (value) {
                const paragraphs = value.split(/\n\n+/).filter(p => p.trim());
                if (paragraphs.length > 0) {
                    el.innerHTML = paragraphs.map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
                }
            }
        });
    }

    // Populate background images
    function populateBackground(data) {
        document.querySelectorAll('[data-field-bg]').forEach(el => {
            const field = el.getAttribute('data-field-bg');
            const value = getValue(data, field);
            if (value) el.style.backgroundImage = `url('${value}')`;
        });
    }

    // Populate image src
    function populateImages(data) {
        document.querySelectorAll('[data-field-src]').forEach(el => {
            const field = el.getAttribute('data-field-src');
            const value = getValue(data, field);
            if (value) {
                el.src = value;
                el.alt = field.replace(/_/g, ' ');
            }
        });
    }

    // Populate links
    function populateLinks(data) {
        document.querySelectorAll('[data-field-href]').forEach(el => {
            const field = el.getAttribute('data-field-href');
            const value = getValue(data, field);
            if (value) el.href = value;
        });
    }

    // Convert YouTube URL to embed format
    function convertYoutubeUrl(url) {
        if (!url) return null;

        // Already embed format
        if (url.includes('youtube.com/embed/')) return url;

        // Extract video ID from various formats
        let videoId = null;

        // Format: https://www.youtube.com/watch?v=VIDEO_ID
        const watchMatch = url.match(/[?&]v=([^&]+)/);
        if (watchMatch) videoId = watchMatch[1];

        // Format: https://youtu.be/VIDEO_ID
        const shortMatch = url.match(/youtu\.be\/([^?&]+)/);
        if (shortMatch) videoId = shortMatch[1];

        if (videoId) {
            return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1`;
        }

        return url;
    }

    // Populate iframes
    function populateIframes(data) {
        document.querySelectorAll('[data-field-iframe]').forEach(el => {
            const field = el.getAttribute('data-field-iframe');
            let value = getValue(data, field);

            // Convert YouTube URL if needed
            if (value && field === 'youtube_video') {
                value = convertYoutubeUrl(value);
            }

            if (value) el.src = value;
        });
    }

    // Populate guest name
    function populateGuestName() {
        const guestName = getGuestName();
        document.querySelectorAll('[data-guest-name]').forEach(el => {
            el.textContent = guestName;
        });
    }

    // Populate gallery
    function populateGallery(data) {
        if (!data.gallery_images || !Array.isArray(data.gallery_images)) return;

        const stack = document.querySelector('.gallery-vertical-stack');
        if (stack && data.gallery_images.length > 0) {
            stack.innerHTML = data.gallery_images.map((url, i) =>
                `<img src="${url}" alt="Gallery ${i + 1}" class="gallery-vertical-img">`
            ).join('');
        }
    }

    // Main init
    async function init() {
        const slug = getSlugFromUrl();

        // Always populate guest name
        populateGuestName();

        if (!slug) {
            console.log('No slug provided, showing default content');
            return;
        }

        console.log('Loading project:', slug);
        const data = await fetchProjectData(slug);

        if (!data) {
            console.error('Project not found');
            return;
        }

        console.log('Project loaded:', data);

        // Populate all fields
        populateText(data);
        populateHtml(data);
        populateBackground(data);
        populateImages(data);
        populateLinks(data);
        populateIframes(data);
        populateGallery(data);

        // Update page title
        if (data.couple_names) {
            document.title = `The Wedding of ${data.couple_names}`;
        }

        // Dispatch event for custom handlers
        window.dispatchEvent(new CustomEvent('projectLoaded', { detail: data }));
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Expose API
    window.KaitoLoader = { init, getSlugFromUrl, getGuestName, fetchProjectData };
})();
