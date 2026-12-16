import { useContext, useMemo } from "react";
import Head from "next/head";
import dynamic from "next/dynamic";

import { AuthContext } from "@context/AuthContext";
import Navbar from "@components/navbar";
import FollowingFeed from "@components/followingFeed";

const Login = dynamic(() => import("@components/login"), { ssr: false });

export default function Home() {
  const { isAuthenticated } = useContext(AuthContext);

  const component = useMemo(() => {
    if (!isAuthenticated) return <Login />;

    return (
      <>
        <Navbar />
        <div className="app-shell">
          <FollowingFeed />
        </div>
      </>
    );
  }, [isAuthenticated]);

  return (
    <>
      <Head>
        <title>Luma</title>
        <meta name="description" content="Luma — Una red hecha de fotos y de las personas detrás de ellas." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/luma-logo.svg" />
      </Head>
      {component}
    </>
  );
}
