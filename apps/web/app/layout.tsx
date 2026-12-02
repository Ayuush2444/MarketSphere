import './style.css';
export const metadata={title:'MarketSphere',description:'Shop independent stores in one marketplace.'};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
