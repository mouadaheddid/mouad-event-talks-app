import re
import ssl
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        # Create unverified SSL context to bypass potential local SSL issues on Windows
        ctx = ssl._create_unverified_context()
        
        # Fetch the RSS feed with a timeout and a user-agent header
        req = urllib.request.Request(FEED_URL, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, context=ctx, timeout=10) as response:
            xml_data = response.read()
        
        # Parse XML
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        updates = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns).text or ''  # e.g., "June 16, 2026"
            
            # Find the link
            link_elem = entry.find("atom:link[@rel='alternate']", ns)
            if link_elem is None:
                link_elem = entry.find("atom:link", ns)
            link = link_elem.attrib.get('href', '') if link_elem is not None else ''
            
            # Parse HTML content
            content_elem = entry.find('atom:content', ns)
            if content_elem is not None:
                content_html = content_elem.text or ''
                
                # Split content by <h3> headings
                parts = re.split(r'<h3>(.*?)</h3>', content_html)
                if len(parts) > 1:
                    for i in range(1, len(parts), 2):
                        category = parts[i].strip()
                        body = parts[i+1].strip() if i+1 < len(parts) else ''
                        updates.append({
                            'date': title,
                            'category': category,
                            'content': body,
                            'link': link
                        })
                else:
                    updates.append({
                        'date': title,
                        'category': 'General',
                        'content': content_html,
                        'link': link
                    })
        return updates, None
    except Exception as e:
        return [], str(e)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    updates, error = fetch_and_parse_feed()
    if error:
        return jsonify({'success': False, 'error': error}), 500
    return jsonify({'success': True, 'data': updates})

if __name__ == '__main__':
    # Using port 8080 and binding locally to 127.0.0.1 to avoid Windows Firewall prompts
    app.run(debug=True, host='127.0.0.1', port=8080)
