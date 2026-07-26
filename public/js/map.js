(function () {
    'use strict';

    var map = L.map('map').setView(window.MAP_CENTER || [20, 0], window.MAP_ZOOM || 2);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    var clusterGroup = L.markerClusterGroup();
    map.addLayer(clusterGroup);

    var allFeatures = [];

    var searchInput = document.getElementById('search');
    var dateFromInput = document.getElementById('dateFrom');
    var dateToInput = document.getElementById('dateTo');
    var clearButton = document.getElementById('clearFilters');
    var visibleCountEl = document.getElementById('visibleCount');

    function popupHtml(props) {
        var name = props.name || 'Unknown venue';
        var link = props.venueUrl
            ? '<a href="' + props.venueUrl + '" target="_blank" rel="noopener">' + name + '</a>'
            : name;
        var date = props.createdAtLocal ? props.createdAtLocal.replace('T', ' ') : '';
        var shout = props.shout ? '<p>' + escapeHtml(props.shout) + '</p>' : '';

        return '<div class="checkin-popup"><h3>' + link + '</h3><p>' + date + '</p>' + shout + '</div>';
    }

    function escapeHtml(str) {
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function renderFeatures(features) {
        clusterGroup.clearLayers();

        var markers = features.map(function (feature) {
            var coords = feature.geometry.coordinates; // [lng, lat]
            var marker = L.marker([coords[1], coords[0]]);
            marker.bindPopup(popupHtml(feature.properties));
            return marker;
        });

        clusterGroup.addLayers(markers);
        visibleCountEl.textContent = features.length;
    }

    function applyFilters() {
        var query = searchInput.value.trim().toLowerCase();
        var from = dateFromInput.value; // YYYY-MM-DD or ''
        var to = dateToInput.value;

        var filtered = allFeatures.filter(function (feature) {
            var props = feature.properties;

            if (query && (!props.name || props.name.toLowerCase().indexOf(query) === -1)) {
                return false;
            }

            var localDate = props.createdAtLocal ? props.createdAtLocal.slice(0, 10) : null;
            if (from && (!localDate || localDate < from)) return false;
            if (to && (!localDate || localDate > to)) return false;

            return true;
        });

        renderFeatures(filtered);
    }

    function debounce(fn, delayMs) {
        var timer = null;
        return function () {
            clearTimeout(timer);
            timer = setTimeout(fn, delayMs);
        };
    }

    var debouncedApplyFilters = debounce(applyFilters, 180);

    searchInput.addEventListener('input', debouncedApplyFilters);
    dateFromInput.addEventListener('change', applyFilters);
    dateToInput.addEventListener('change', applyFilters);

    clearButton.addEventListener('click', function () {
        searchInput.value = '';
        dateFromInput.value = '';
        dateToInput.value = '';
        renderFeatures(allFeatures);
    });

    fetch('/api/checkins.geojson')
        .then(function (res) { return res.json(); })
        .then(function (geojson) {
            allFeatures = geojson.features || [];
            renderFeatures(allFeatures);

            if (allFeatures.length && !window.MAP_CENTER_OVERRIDDEN) {
                map.fitBounds(clusterGroup.getBounds(), { padding: [20, 20], maxZoom: 13 });
            }
        })
        .catch(function (err) {
            console.error('[map] Failed to load check-ins:', err);
        });
})();
