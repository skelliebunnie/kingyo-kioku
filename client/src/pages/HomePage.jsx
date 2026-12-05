const HomePage = () => {
	return (
		<>
		<div className="wrapper">
			<h2 className="welcome">Welcome to Kingyo Kioku - Goldfish Memory!</h2>
			<p><strong>Kingyo Kioku</strong> is an "endless srs" flashcard app for studying <mark>Kanji Reading</mark>. You can review as many cards as you want for as long as you want. Cards will only "level up" if they're "due" rather than every time you see them, so you still get the SRS aspect while being able to review for as long as you want.</p>
			<figure className="card reverse">
				<img src="assets/screenshots/screenshot_study2.png" alt="Screenshot of the study page" />
				<figcaption>
					<h3>Study</h3>
					<p>Get started right away with one of the default, built-in word lists based on the JLPT lists, or create one of your own! Every word in the "history" bar at the top can display information about the word as well as the example sentence and its translation (in English).</p>
					<p>Simply <mark>type out</mark> what you think the reading is for the highlighted kanji/word - taking into account the surrounding kanji! - and see if you're right!</p>
				</figcaption>
			</figure>
			
			<figure className="card">
				<img src="assets/screenshots/screenshot_profile.png" alt="Screenshot of the profile page" />
				<figcaption>
					<h3>Stats</h3>
					<p>As you study, you <strong>gain experience (XP)</strong> for each correct card. You can see your XP and progress bar on the study page, but you can also review more detailed information on your <mark>profile page</mark>! Here you can see how many words you've seen overall, as well as the number of words you've mastered, cards you've seen, and your accuracy rating.</p>
					<p>You can also <em>reset your stats</em> if you want to start with a clean slate!</p>
				</figcaption>
			</figure>
			
			<figure className="card reverse">
				<img src="assets/screenshots/screenshot_kanjidetail.png" alt="Screenshot of the kanji detail page" />
				<figcaption>
					<h3>Kanji Details</h3>
					<p>Want to <mark>learn more</mark> about a specific kanji? Just head to your <strong>progress page</strong>, view your lists by kanji, and click the one you want to review!</p>
					<p>You'll see <strong>onyomi and kunyomi</strong> as well as glosses, JLPT level, number of strokes, Grade level, and <em>frequency of use in the Mainichi Shinbun</em>. <small>This data comes from the kanjiApi.</small></p>
				</figcaption>
			</figure>
			
			<figure className="card">
				<img src="assets/screenshots/screenshot_progress.png" alt="Screenshot of the progress page" />
				<figcaption>
					<h3>Progress</h3>
					<p>See <mark>how well</mark> you know the kanji and words you're learning in a single grid! Sort alphabetically, by least known first, or by most known first and switch between lists and words VS kanji to understand where you are in your journey.</p>
				</figcaption>
			</figure>
			
			<figure className="card reverse align-top">
					<img src="assets/screenshots/screenshot_lists.png" alt="Screenshot of the lists page" />
				<figcaption>
					<h3>Lists</h3>
					<p><mark>Create</mark> your own lists, make them public so other users can study with them, or use a list someone else has made!</p>
				</figcaption>
			</figure>
			
			<figure className="card reverse">
				<img src="assets/screenshots/screenshot_publiclists.png" alt="Screenshot of the public lists page" />
				<figcaption>
					<h3>Public Lists</h3>
					<p><mark>Copying</mark> a publicized list will create a new list in your collection, allowing you to <strong>edit</strong> (and delete) the copy. Or, simply add the list to your collection - which let's you get all the updates the original author makes to the list!</p>
				</figcaption>
			</figure>
			
			<figure className="card">
				<img src="assets/screenshots/screenshot_options.png" alt="Screenshot of the options panel" />
				<figcaption>
					<h3>Options</h3>
					<p>Want to <mark>try a different look/feel</mark> for the site, or need "colorblind" options for the kanji/word level colors? Check out the options panel! Here you can set the <strong>theme</strong>, <strong>"levels" color palette</strong>, and even toggle a <strong>"handwritten Japanese" font</strong> and whether or not to show the <em>English translation</em> of sentences on the flash cards!</p>
				</figcaption>
			</figure>
			
		</div>
		</>
	)
}

export default HomePage;