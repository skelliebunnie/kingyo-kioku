import { Link } from 'react-router';

const AboutPage = () => {
	return (
		<>
		<div className="wrapper">
		<section className="container justify-center">
			<p>This site was built with the help of Claude to create API requests and set up the framework.</p>
			<p>Sentences come from <Link to="https://tatoeba.org/">Tatoeba.org</Link>, <Link to="https://jisho.org/">Jisho.org</Link>, <Link to="https://kanji.reader.bz/examples/">Kanji.reader.bz</Link>, and some were created manually.</p>
			<p>Kanji information comes from <Link to="https://kanjiapi.dev/">Kanji API</Link>.</p>
		</section>
		</div>
		</>
	)
}

export default AboutPage;