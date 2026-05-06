
const mineWhiteBody = ({ children }: { children: React.ReactNode }) => {

    return (
        <div>
            <div className="bg-white  min-h-[calc(100vh-200px)] rounded-xl shadow">
                {children}
            </div>
        </div>

    );
};

export default mineWhiteBody;