import { Link } from "react-router";

const Page404 = () => {
	return (
		<>
		<div className="wrapper">
			<h2 className="welcome">404</h2>
			<figure className="card">
				<img src="assets/goldfish.png" width={400} className="borderless invert" alt="drawing of a goldfish" />
				<figcaption>
					<h3 className="borderless">Where Am I?</h3>
					<p>Uh-oh, looks like you're a bit lost! Start over on the <Link to="/">Home page</Link>, or use the links at the top of the page to get where you're going!</p>
				</figcaption>
			</figure>
		</div>
		</>
	)
}

export default Page404;