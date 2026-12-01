/* ANSMET collection map. Expects d3, topojson, and common.js. */
(function () {
  'use strict';

  var fmt = d3.format(',');
  var DATA_URL = 'data.json';
  var ATLAS_URL = 'vendor/countries-50m.json';

  fetchJSON(DATA_URL).then(init).catch(function (err) {
    console.error(err);
    var tip = document.getElementById('tip');
    if (tip) {
      tip.style.display = 'block';
      tip.textContent = 'Could not load map data (data.json).';
    }
  });

  function init(D) {
    var sel = document.getElementById('fcls');
    var y0 = document.getElementById('y0');
    var y1 = document.getElementById('y1');
    var fsize = document.getElementById('fsize');
    var dl = document.getElementById('dl');
    var sn = document.getElementById('sn');
    var sm = document.getElementById('sm');
    var ss = document.getElementById('ss');

    D.cls.forEach(function (c, i) { sel.add(new Option(c, i)); });
    var yrs = D.rows.map(function (r) { return r[4]; }).filter(function (y) { return y > 0; });
    var Y0 = d3.min(yrs), Y1 = d3.max(yrs);
    y0.value = Y0;
    y1.value = Y1;

    var svg = d3.select('#map');
    var W = svg.node().clientWidth || 800;
    var H = 640;
    var proj = d3.geoAzimuthalEquidistant().rotate([0, 90]).clipAngle(32);
    var path = d3.geoPath(proj);
    var g = svg.append('g');
    var gl = g.append('g');
    var gs = g.append('g');
    svg.call(d3.zoom().scaleExtent([1, 12]).on('zoom', function (e) {
      g.attr('transform', e.transform);
      gs.selectAll('circle').attr('stroke-width', 0.8 / e.transform.k);
      gs.selectAll('text').attr('font-size', 10 / e.transform.k);
    }));
    var tip = d3.select('#tip');

    function filtered() {
      var c = sel.value, a = +y0.value, b = +y1.value;
      return D.rows.filter(function (r) {
        return (c === '' || r[2] == +c) && r[4] >= a && r[4] <= b;
      });
    }

    function update() {
      var rows = filtered();
      var by = d3.group(rows, function (r) { return r[1]; });
      var agg = Array.from(by, function (kv) {
        var k = kv[0], v = kv[1];
        return {k: k, s: D.sites[k], n: v.length, m: d3.sum(v, function (r) { return r[5]; }), v: v};
      }).filter(function (d) { return d.s; });
      var key = fsize.value;
      var r = d3.scaleSqrt().domain([0, d3.max(agg, function (d) { return d[key]; }) || 1]).range([2, 34]);
      agg.sort(function (a, b) { return b[key] - a[key]; });
      var cs = gs.selectAll('g.s').data(agg, function (d) { return d.k; }).join(function (en) {
        var e = en.append('g').attr('class', 's');
        e.append('circle').attr('class', 'site');
        e.append('text').attr('class', 'lbl').attr('text-anchor', 'middle');
        return e;
      });
      cs.attr('transform', function (d) { return 'translate(' + proj([d.s.lon, d.s.lat]) + ')'; });
      cs.select('circle').attr('r', function (d) { return r(d[key]); }).on('mousemove', function (e, d) {
        var top = d3.rollups(d.v, function (v) { return v.length; }, function (x) { return D.sub[x[3]] || '?'; })
          .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
        var ext = d3.extent(d.v, function (x) { return x[4]; });
        var box = document.getElementById('mapbox').getBoundingClientRect();
        tip.style('display', 'block')
          .style('left', (e.clientX - box.left + 14) + 'px')
          .style('top', (e.clientY - box.top + 10) + 'px')
          .html(
            '<b>' + escapeHtml(d.s.n) + '</b> (' + escapeHtml(d.k) + ')<br>' +
            fmt(d.n) + ' meteorites · ' + fmt(Math.round(d.m / 10) / 100) + ' kg<br>' +
            'Years: ' + ext[0] + '–' + ext[1] + '<br><i>Top classes:</i><br>' +
            top.map(function (t) { return escapeHtml(t[0]) + ': ' + fmt(t[1]); }).join('<br>') +
            '<br><span class="tip-mut">coord. confidence: ' + escapeHtml(d.s.c) + '</span>'
          );
      }).on('mouseleave', function () { tip.style('display', 'none'); });
      cs.select('text').attr('dy', function (d) { return -r(d[key]) - 3; }).text(function (d) { return d.n >= 300 ? d.k : ''; });
      sn.textContent = fmt(rows.length);
      sm.textContent = fmt(Math.round(d3.sum(rows, function (r) { return r[5]; }) / 1000));
      ss.textContent = agg.length;
      bars('#hy', d3.rollups(rows, function (v) { return v.length; }, function (r) { return r[4]; }).sort(function (a, b) { return a[0] - b[0]; }), true);
      bars('#hc', d3.rollups(rows, function (v) { return v.length; }, function (r) { return D.cls[r[2]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8), false);
    }

    function bars(id, data, vert) {
      var s = d3.select(id);
      s.selectAll('*').remove();
      var w = +s.attr('width'), h = +s.attr('height');
      if (vert) {
        var x = d3.scaleBand().domain(data.map(function (d) { return d[0]; })).range([28, w - 4]).padding(0.15);
        var y = d3.scaleLinear().domain([0, d3.max(data, function (d) { return d[1]; }) || 1]).range([h - 18, 6]);
        s.selectAll('rect').data(data).join('rect').attr('class', 'bar')
          .attr('x', function (d) { return x(d[0]); }).attr('width', x.bandwidth())
          .attr('y', function (d) { return y(d[1]); }).attr('height', function (d) { return h - 18 - y(d[1]); })
          .append('title').text(function (d) { return d[0] + ': ' + d[1]; });
        s.append('g').attr('class', 'axis').attr('transform', 'translate(0,' + (h - 18) + ')')
          .call(d3.axisBottom(x).tickValues(x.domain().filter(function (v) { return v % 10 == 0; })));
        s.append('g').attr('class', 'axis').attr('transform', 'translate(28,0)')
          .call(d3.axisLeft(y).ticks(4, '~s'));
      } else {
        var yb = d3.scaleBand().domain(data.map(function (d) { return d[0]; })).range([0, h]).padding(0.2);
        var xb = d3.scaleLinear().domain([0, d3.max(data, function (d) { return d[1]; }) || 1]).range([0, w - 200]);
        s.selectAll('rect').data(data).join('rect').attr('class', 'bar')
          .attr('x', 150).attr('y', function (d) { return yb(d[0]); })
          .attr('height', yb.bandwidth()).attr('width', function (d) { return xb(d[1]); });
        s.selectAll('text.l').data(data).join('text')
          .attr('x', 146).attr('y', function (d) { return yb(d[0]) + yb.bandwidth() / 2 + 4; })
          .attr('text-anchor', 'end').attr('fill', '#cfe').attr('font-size', 11)
          .text(function (d) { return d[0].length > 24 ? d[0].slice(0, 23) + '…' : d[0]; });
        s.selectAll('text.v').data(data).join('text')
          .attr('x', function (d) { return 154 + xb(d[1]); })
          .attr('y', function (d) { return yb(d[0]) + yb.bandwidth() / 2 + 4; })
          .attr('fill', '#8aa1b8').attr('font-size', 11)
          .text(function (d) { return fmt(d[1]); });
      }
    }

    fetchJSON(ATLAS_URL).then(function (t) {
      var ant = topojson.feature(t, t.objects.countries).features.filter(function (f) {
        return f.properties.name === 'Antarctica';
      });
      proj.fitExtent([[20, 20], [W - 20, H - 20]], {type: 'FeatureCollection', features: ant});
      gl.append('path').attr('class', 'grat').attr('d', path(d3.geoGraticule().step([30, 10])()));
      gl.selectAll('.land').data(ant).join('path').attr('class', 'land').attr('d', path);
      update();
    }).catch(function (e) {
      console.error(e);
      proj.scale(W * 1.4).translate([W / 2, H / 2]);
      update();
    });

    [sel, y0, y1, fsize].forEach(function (e) { e.addEventListener('change', update); });
    dl.addEventListener('click', function (e) {
      e.preventDefault();
      var rows = filtered();
      var csv = 'name,sitecode,class_group,classification,year,original_mass_g\n' +
        rows.map(function (r) {
          return [r[0], r[1], D.cls[r[2]], D.sub[r[3]], r[4], r[5]].map(csvCell).join(',');
        }).join('\n');
      downloadCSV('antmet_filtered.csv', csv);
    });
  }
})();
