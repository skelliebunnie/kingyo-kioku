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
				<p>
					SkellieBunnie &copy; {year} 
					{/* | <Link to="/about">About</Link> */}
				</p>
				<OptionsMenu />
		</footer>
	)
}

export default SiteFooter;