"use strict";

var assert = require('assert');

global.btoa = global.btoa || function(value) {
  return Buffer.from(value, 'binary').toString('base64');
};
global.atob = global.atob || function(value) {
  return Buffer.from(value, 'base64').toString('binary');
};

var init = require('../src/js/init');

function freshDocument(search, referrer) {
  var jar = {};
  var doc = {
    location: {
      href: 'https://shop.example/product' + search,
      hostname: 'shop.example',
      pathname: '/product'
    },
    referrer: referrer || ''
  };

  Object.defineProperty(doc, 'cookie', {
    get: function() {
      var parts = [], name;
      for (name in jar) {
        if (jar.hasOwnProperty(name)) { parts.push(name + '=' + jar[name]); }
      }
      return parts.join('; ');
    },
    set: function(value) {
      var pair = String(value).split(';')[0],
          separator = pair.indexOf('=');
      if (separator < 1) { return; }
      jar[pair.substring(0, separator)] = pair.substring(separator + 1);
    }
  });

  return doc;
}

function visit(search, referrer) {
  global.window = { location: { search: search } };
  global.document = freshDocument(search, referrer);
  return init({}).current;
}

function assertGooglePaid(label, search) {
  var current = visit(search, '');
  assert.strictEqual(current.typ, 'utm', label + ' should be classified as utm traffic');
  assert.strictEqual(current.src, 'google', label + ' should resolve source google');
  assert.strictEqual(current.mdm, 'cpc', label + ' should resolve medium cpc');
  assert.strictEqual(current.cmp, 'google_cpc', label + ' should resolve campaign google_cpc');
}

assertGooglePaid('wbraid', '?wbraid=wbr_123');
assertGooglePaid('gbraid', '?gbraid=gbr_123');
assertGooglePaid('gclid', '?gclid=gcl_123');

var withWbraidAndUtm = visit('?wbraid=wbr_123&utm_source=newsletter&utm_campaign=spring', '');
assert.strictEqual(withWbraidAndUtm.src, 'newsletter', 'utm_source must win over wbraid');
assert.strictEqual(withWbraidAndUtm.cmp, 'spring', 'utm_campaign must win over wbraid');

var utmOnly = visit('?utm_source=newsletter', '');
assert.strictEqual(utmOnly.typ, 'utm');
assert.strictEqual(utmOnly.src, 'newsletter');
assert.strictEqual(utmOnly.mdm, '(none)', 'utm-only traffic must not be forced to cpc');
assert.strictEqual(utmOnly.cmp, '(none)');

var yandex = visit('?yclid=ycl_123', '');
assert.strictEqual(yandex.src, 'yandex', 'yclid routing must stay intact');
assert.strictEqual(yandex.cmp, 'yandex_cpc');

var direct = visit('', '');
assert.strictEqual(direct.typ, 'typein', 'an untagged direct visit must stay typein');
assert.strictEqual(direct.src, '(direct)');
assert.strictEqual(direct.mdm, '(none)');

var organic = visit('', 'https://www.google.com/search?q=shoes');
assert.strictEqual(organic.typ, 'organic', 'a google referrer must stay organic');
assert.strictEqual(organic.src, 'google');
assert.strictEqual(organic.mdm, 'organic');

console.log('click id tests passed');
