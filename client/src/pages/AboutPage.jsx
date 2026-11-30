import { Link } from 'react-router';

const AboutPage = () => {
	return (
		<>
		<div className="wrapper">
			<div className="container">
				<h2>About & Credits</h2>
				<p>
				This site was built with the help of AI to create routes and <em>import</em> data. The actual data <em><strong>is not AI generated</strong></em> (on my end) - but comes from a variety of sources, including:
				</p>
				<ul>
					<li><strong>Sentences</strong> from <Link to="https://tatoeba.org">Tatoeba</Link>, <Link to="https://jisho.org">Jisho.org</Link>, and <Link to="https://kanji.reader.bz/">人名漢字辞典 - 読み方検索</Link>, as well as manually written sentences.</li>
					<li><strong>Kanji details and word data</strong> are from <Link to="https://kanjiapi.dev">Kanji API</Link>, with a few manual additions.</li>
				</ul>
				<p>If you have any questions about the site, how it was developed, or the data, please don't hesitate to <Link to="/contact">reach out</Link>.</p>
			</div>
		</div>
		</>
	)
}

export default AboutPage;