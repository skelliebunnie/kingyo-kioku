import json
import re
import pymysql
import fugashi

# Configuration
DB_CONFIG = {
    'host': '127.0.0.1',
    'user': 'root',
    'password': 'password',
    'database': 'kingyo_kioku',
    'charset': 'utf8mb4',
    'cursorclass': pymysql.cursors.DictCursor
}

JMDICT_JSON_PATH = 'words.json'  # Path to your converted JMdict JSON file

def load_jmdict_jlpt(json_path):
    """
    Loads JMdict JSON and builds a mapping of surface forms/readings 
    to old JLPT levels (1 to 4).
    """
    print("Loading JMdict JSON...")
    word_jlpt_map = {}
    
    with open(json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)
        
    entries = data.get('words', data) if isinstance(data, dict) else data
    
    for entry in entries:
        jlpt_level = None
        
        # Safely extract jlpt whether it's an int, string, list, or missing
        jlpt_raw = entry.get('jlpt')
        
        if jlpt_raw is not None:
            # Normalize to a list so we can always iterate safely
            if isinstance(jlpt_raw, (int, str)):
                tags = [jlpt_raw]
            elif isinstance(jlpt_raw, list):
                tags = jlpt_raw
            else:
                tags = []
                
            for tag in tags:
                tag_str = str(tag).lower()
                # If it's a raw integer like 1, 2, 3, 4, 5 directly:
                if tag_str in ['1', 'n1']:
                    jlpt_level = 1
                elif tag_str in ['2', 'n2']:
                    jlpt_level = 2
                elif tag_str in ['3', 'n3']:
                    jlpt_level = 3
                elif tag_str in ['4', '5', 'n4', 'n5'] or '5' in tag_str or '4' in tag_str:
                    jlpt_level = 4
                elif '2' in tag_str:
                    jlpt_level = 2
                elif '1' in tag_str:
                    jlpt_level = 1
                
        if not jlpt_level:
            continue
            
        # Map kanji and readings to this JLPT level
        kanji_elements = [k.get('text', '') for k in entry.get('kanji', [])]
        kana_elements = [k.get('text', '') for k in entry.get('kana', [])]
        
        for k in kanji_elements + kana_elements:
            if k:
                if k not in word_jlpt_map or jlpt_level < word_jlpt_map[k]:
                    word_jlpt_map[k] = jlpt_level
                    
    print(f"Loaded {len(word_jlpt_map)} vocabulary-to-JLPT mappings.")
    return word_jlpt_map

def get_kanji_jlpt(kanji_char):
    """
    Optional: Rule-based or dictionary-based lookup for individual kanji JLPT levels (4 to 1).
    You can expand this with a static dictionary of kanji by JLPT level.
    """
    # Placeholder: Default to Level 2 or check against a known kanji list if available
    return None

def evaluate_sentence(text, word_map, tagger):
    """
    Tokenizes a sentence and determines its JLPT rating based on 
    the hardest word or kanji found (1 is hardest, 4 is easiest).
    """
    nodes = tagger(text)
    max_difficulty = 4  # Start at easiest (4)
    
    for node in nodes:
        surface = node.surface
        
        # 1. Check vocabulary mapping
        if surface in word_map:
            level = word_map[surface]
            # In old 4-1 scale, lower number = harder (1 is N1, 4 is N5/4)
            if level < max_difficulty:
                max_difficulty = level
                
        # 2. Check individual kanji characters in the token
        for char in surface:
            if re.match(r'[\u4e00-\u9faf]', char): # Is Kanji
                kanji_level = get_kanji_jlpt(char)
                if kanji_level and kanji_level < max_difficulty:
                    max_difficulty = kanji_level
                    
    return max_difficulty

def main():
    word_map = load_jmdict_jlpt(JMDICT_JSON_PATH)
    tagger = fugashi.Tagger()
    
    connection = pymysql.connect(**DB_CONFIG)
    try:
        with connection.cursor() as cursor:
            # Fetch all sentences
            cursor.execute("SELECT id, ja FROM sentences WHERE jlpt IS NULL")
            sentences = cursor.fetchall()
            print(f"Processing {len(sentences)} sentences...")
            
            update_batch = []
            for row in sentences:
                sentence_id = row['id']
                ja_text = row['ja']
                
                # Evaluate difficulty
                jlpt_rating = evaluate_sentence(ja_text, word_map, tagger)
                update_batch.append((jlpt_rating, sentence_id))
                
                # Batch update every 1000 records
                if len(update_batch) >= 1000:
                    cursor.executemany("UPDATE sentences SET jlpt = %s WHERE id = %s", update_batch)
                    connection.commit()
                    update_batch = []
                    print("Committed batch of 1000...")
                    
            # Final batch
            if update_batch:
                cursor.executemany("UPDATE sentences SET jlpt = %s WHERE id = %s", update_batch)
                connection.commit()
                
        print("Sentence JLPT rating assignment complete!")
    finally:
        connection.close()

if __name__ == '__main__':
    main()