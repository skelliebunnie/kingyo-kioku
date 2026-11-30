import { Link } from "react-router";
import OptionsMenu from "../components/OptionsMenu";
import "../styles/components/SiteFooter.css";

function getYear() {
	return new Date().getFullYear();
}

const SiteFooter = () => {
	const year = getYear();
	
	return (
		<footer className="site-footer">
				<p className="links">
					<span>SkellieBunnie &copy; {year} </span>
					<span className="link"><Link to="/contact">Contact</Link></span>
					<span className="link"><Link to="/about">About</Link></span>
				</p>
				<OptionsMenu />
		</footer>
	)
}

export default SiteFooter;