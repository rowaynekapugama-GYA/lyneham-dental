#!/bin/bash
# Lyneham Dental Care go-live checks. Read only: nothing is changed anywhere.
# Runs on a Mac (dig, whois and curl are built in). The docs folder is not deployed.
#
#   bash docs/check-golive.sh dns                                  DNS records today (also saved to your Desktop)
#   bash docs/check-golive.sh hosts                                where http, https, apex and www land now
#   bash docs/check-golive.sh pre https://lyneham-dental.vercel.app before the switch, against the preview
#   bash docs/check-golive.sh live                                 straight after the switch, against the live domain
#
# A line starting "FAIL" needs looking at before (pre) or straight after (live) the switch.

DOMAIN="lynehamdentalcare.com.au"
LIVE="https://$DOMAIN"
MODE="${1:-}"
FAILS=0

ok()   { printf '  ok    %s\n' "$*"; }
bad()  { printf '  FAIL  %s\n' "$*"; FAILS=$((FAILS + 1)); }
head_of() { curl -s -o /dev/null -m 20 -w '%{http_code} %{redirect_url}' "$1"; }

# Old Drupal addresses (path, then where it should land)
OLD_MAP='/about-us /about-us/
/services /services/
/patient-information /patient-information/
/contact /contact/
/service/preventative-care /services/preventative/check-up-and-clean/
/service/childrens-dentistry /services/preventative/childrens-dentistry/
/service/cosmetic-enhancements /services/cosmetic/
/service/tooth-reconstruction-cerec-one-visit-dentistry /services/restorative/cerec-one-visit-crowns/
/service/root-canal-treatment /services/restorative/root-canal-treatment/
/service/grinding-and-temporomandibular-joint-dysfunction /services/general/grinding-clenching-tmj/
/service/extractions /services/general/extractions/
/service/emergency-dentist-our-canberra-patients /services/general/dental-emergencies/
/node/64 /services/preventative/check-up-and-clean/
/node/68 /services/preventative/childrens-dentistry/
/node/65 /services/cosmetic/
/node/19 /services/restorative/cerec-one-visit-crowns/
/node/66 /services/restorative/root-canal-treatment/
/node/70 /services/general/grinding-clenching-tmj/
/node/67 /services/general/extractions/
/node/71 /services/general/dental-emergencies/
/node/1 /
/our-team-dr-patrick-huang /our-team/dr-patrick-huang/
/our-team-dr-hung-ting-lin /our-team/dr-hung-ting-lin/
/our-team-dr-kaitlyn-beers /our-team/dr-kaitlyn-beers/
/our-team-dr-teresa-viengkhou /our-team/dr-teresa-viengkhou/
/news /blog/
/news/history-lyneham-dental-care /about-us/
/news/retired-team-members /our-team/
/news/your-safety-our-first-priority /about-us/
/news/important-information-lyneham-dental-care /patient-information/
/rss.xml /blog/
/tags/dentist-lyneham-canberra /
/taxonomy/term/1 /
/user /
/sites/default/files/images/max.jpg /
/portfolio /services/
/smile-gallery /
/implant-restorations /services/restorative/implant-restorations/
/clear-aligners /services/cosmetic/clear-aligners/
/service/extractions/ /services/general/extractions/
/node/64/ /services/preventative/check-up-and-clean/'

check_old_addresses() {   # $1 = base address
  echo "== Old Drupal addresses: one redirect, straight to a working page"
  echo "$OLD_MAP" | while read -r P WANT; do
    [ -z "$P" ] && continue
    R="$(head_of "$1$P")"; CODE="${R%% *}"; LOC="${R#* }"; LOC="${LOC#$1}"
    case "$CODE" in 301|308) ;; *) echo "  FAIL  $P gave $CODE, expected a redirect to $WANT"; continue ;; esac
    if [ "$LOC" != "$WANT" ]; then echo "  FAIL  $P goes to $LOC, expected $WANT"; continue; fi
    R2="$(head_of "$1$WANT")"
    if [ "${R2%% *}" = "200" ]; then printf '  ok    %-58s %s %s\n' "$P" "$CODE" "$WANT"; else echo "  FAIL  $P lands on $WANT, which gave ${R2%% *} (chain or broken)"; fi
  done | tee /tmp/ldc-old.txt
  grep -q FAIL /tmp/ldc-old.txt && FAILS=$((FAILS + 1))
}

check_pages() {   # $1 = base address: every sitemap page answers 200 directly
  echo "== Every page in the sitemap answers 200 without a redirect"
  N=0
  for U in $(curl -s -m 20 "$1/sitemap.xml" | grep -o '<loc>[^<]*' | sed 's/<loc>//'); do
    P="${U#$LIVE}"; R="$(head_of "$1$P")"; N=$((N + 1))
    [ "${R%% *}" = "200" ] || bad "$P gave ${R%% *}"
  done
  [ "$N" -gt 30 ] && ok "$N sitemap pages checked" || bad "sitemap has only $N addresses"
  R="$(head_of "$1/no-such-page-$$/")"; [ "${R%% *}" = "404" ] && ok "unknown page returns 404" || bad "unknown page returned ${R%% *}"
  R="$(head_of "$1/blog")"; [ "$R" = "308 $1/blog/" ] && ok "address without a slash gets one 308 to the slash form" || bad "/blog gave $R"
  curl -s -m 20 "$1/blog/" | grep -q 'noindex, follow' && ok "/blog/ is noindex, follow (no articles yet)" || bad "/blog/ is missing its noindex"
  curl -s -m 20 "$1/book-online/" | grep -q 'bookings.zavy360.com' && ok "/book-online/ has the Zavy iframe" || bad "/book-online/ has no Zavy iframe"
  R="$(head_of "$1/api/enquiry")"; [ "${R%% *}" = "405" ] && ok "enquiry function is deployed (GET refused with 405, nothing sent)" || bad "/api/enquiry gave ${R%% *}, expected 405"
}

case "$MODE" in
  dns)
    OUT="$HOME/Desktop/lyneham-dns-$(date '+%Y-%m-%d-%H%M').txt"
    {
      echo "== DNS for $DOMAIN ($(date '+%d %b %Y %H:%M'))"
      for t in NS SOA A AAAA MX TXT CAA; do echo "-- $t"; dig +noall +answer "$DOMAIN" "$t"; done
      echo "-- www";     dig +noall +answer "www.$DOMAIN" CNAME; dig +noall +answer "www.$DOMAIN" A
      echo "-- _dmarc";  dig +noall +answer "_dmarc.$DOMAIN" TXT
      echo "-- DKIM (common selectors)"
      for s in default selector1 selector2 google k1 s1 s2 dkim mail; do dig +noall +answer "$s._domainkey.$DOMAIN" TXT CNAME; done
      echo "-- mail, webmail, autodiscover, ftp, cpanel (often on the same server as the old site)"
      for h in mail webmail autodiscover ftp cpanel smtp imap pop; do dig +noall +answer "$h.$DOMAIN"; done
      echo "-- autodiscover SRV"; dig +noall +answer "_autodiscover._tcp.$DOMAIN" SRV
      echo "-- whois: registrar and name servers"
      whois "$DOMAIN" 2>/dev/null | grep -iE 'registrar name|reseller|name server|status|registrant:' | head -14
      echo "-- who answers for the web server today"
      curl -sI -m 15 "https://$DOMAIN/" | grep -iE '^(server|x-powered-by|x-generator|x-drupal)'
    } | tee "$OUT"
    echo; echo "Saved to $OUT. Keep it: it is the record of what was there before the switch."
    exit 0
    ;;
  hosts)
    for u in "http://$DOMAIN/" "https://$DOMAIN/" "http://www.$DOMAIN/" "https://www.$DOMAIN/"; do
      printf '  %-40s %s\n' "$u" "$(head_of "$u")"
    done
    exit 0
    ;;
  pre)
    BASE="${2:?Give the preview address, for example https://lyneham-dental.vercel.app}"; BASE="${BASE%/}"
    echo "== Preview $BASE"
    H="$(curl -sI -m 20 "$BASE/")"
    echo "$H" | grep -qi 'x-robots-tag: noindex' && ok "preview is kept out of Google (X-Robots-Tag noindex)" || bad "preview has no X-Robots-Tag noindex"
    echo "$H" | grep -qi 'content-security-policy' && ok "security headers present" || bad "no Content-Security-Policy header"
    curl -s -m 20 "$BASE/" | grep -q "<link rel=\"canonical\" href=\"$LIVE/\">" && ok "canonical points at the live domain" || bad "homepage canonical is not $LIVE/"
    check_pages "$BASE"
    check_old_addresses "$BASE"
    ;;
  live)
    echo "== Live $LIVE"
    curl -s -o /dev/null -m 20 "$LIVE/" && ok "HTTPS works (certificate accepted)" || bad "HTTPS failed: certificate not issued yet, or DNS not moved"
    curl -sI -m 20 "$LIVE/" | grep -qi '^server: Vercel' && ok "apex is served by Vercel" || bad "apex is not on Vercel yet (DNS still old, or cached)"
    R="$(head_of "https://www.$DOMAIN/")"; [ "$R" = "308 $LIVE/" ] && ok "www goes to the apex with a 308" || bad "www gave $R"
    R="$(head_of "http://$DOMAIN/")";      case "$R" in 30[178]" $LIVE/") ok "http goes to https" ;; *) bad "http gave $R" ;; esac
    R="$(head_of "http://www.$DOMAIN/")";  case "$R" in 30[178]*) ok "http://www redirects ($R)" ;; *) bad "http://www gave $R" ;; esac
    H="$(curl -sI -m 20 "$LIVE/")"
    echo "$H" | grep -qi 'x-robots-tag' && bad "live domain sends X-Robots-Tag (should not)" || ok "live domain is indexable (no X-Robots-Tag)"
    curl -s -m 20 "$LIVE/" | grep -q 'name="robots"' && bad "homepage has a robots meta tag" || ok "homepage has no robots meta tag"
    curl -s -m 20 "$LIVE/" | grep -q "<link rel=\"canonical\" href=\"$LIVE/\">" && ok "homepage canonical is $LIVE/" || bad "homepage canonical wrong"
    curl -s -m 20 "$LIVE/robots.txt" | grep -q "Sitemap: $LIVE/sitemap.xml" && ok "robots.txt names the sitemap" || bad "robots.txt wrong"
    curl -s -m 20 "$LIVE/sitemap.xml" | grep -q 'vercel.app' && bad "sitemap mentions vercel.app" || ok "sitemap is on the live domain"
    check_pages "$LIVE"
    check_old_addresses "$LIVE"
    echo "== Email records (must be the same as before the switch)"
    dig +short "$DOMAIN" MX | sort
    dig +short "$DOMAIN" TXT | grep -i spf
    LAST="$(ls -t "$HOME"/Desktop/lyneham-dns-*.txt 2>/dev/null | head -1)"
    if [ -n "$LAST" ]; then
      BEFORE="$(sed -n '/^-- MX/,/^-- /p' "$LAST" | grep -i 'MX' | awk '{print $NF}' | sort)"
      NOW="$(dig +noall +answer "$DOMAIN" MX | awk '{print $NF}' | sort)"
      [ "$BEFORE" = "$NOW" ] && ok "MX records match the saved check ($LAST)" || bad "MX records differ from $LAST"
    else
      echo "  note  no saved dns check on the Desktop to compare with"
    fi
    echo "== By hand: send a test enquiry from /contact/, start a Zavy booking to the time-slot step, and email admin@ from a personal address"
    ;;
  *)
    sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit 1 ;;
esac
echo
[ "$FAILS" = 0 ] && echo "All checks passed." || echo "$FAILS check(s) need attention: see FAIL above."
